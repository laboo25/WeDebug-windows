#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app;
mod core;
mod modules;
mod registry;

use std::sync::{Arc, Mutex};
use slint::{ComponentHandle, Model, ModelRc, VecModel, Weak};

use app::inspector::run_inspection;
use app::state::{
    apply_cdp_snapshot, extract_host_label, normalize_url, sync_browser_ui, BrowserState,
    TabSession,
};
use core::cdp;
use core::version;
use modules::register_default_modules;
use registry::ModuleRegistry;

slint::include_modules!();

fn trigger_inspection(
    ui_weak: Weak<MainWindow>,
    registry: Arc<ModuleRegistry>,
    state: Arc<Mutex<BrowserState>>,
    tab_id: i32,
    raw_url: String,
    push_history: bool,
) {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        if let Ok(mut guard) = state.lock() {
            if let Some(tab) = guard.tab_mut(tab_id) {
                tab.error_message = "Enter a public http:// or https:// URL to inspect.".to_string();
            }
            if let Some(ui) = ui_weak.upgrade() {
                sync_browser_ui(&ui, &registry, &guard);
            }
        }
        return;
    }

    let normalized = normalize_url(trimmed);
    {
        let Ok(mut guard) = state.lock() else { return };
        if let Some(tab) = guard.tab_mut(tab_id) {
            if push_history {
                let keep_len = (tab.history_index + 1).max(0) as usize;
                tab.history.truncate(keep_len);
                tab.history.push(normalized.clone());
                tab.history_index = (tab.history.len() - 1) as isize;
            }
            tab.url_input = normalized.clone();
            tab.title = extract_host_label(&normalized);
            tab.is_loading = true;
            tab.error_message.clear();
        }
        if let Some(ui) = ui_weak.upgrade() {
            sync_browser_ui(&ui, &registry, &guard);
        }
    }

    tokio::spawn(async move {
        let outcome = run_inspection(&registry, &normalized).await;
        let _ = slint::invoke_from_event_loop(move || {
            let Ok(mut guard) = state.lock() else { return };
            let mut recent_to_record: Option<String> = None;
            if let Some(tab) = guard.tab_mut(tab_id) {
                tab.is_loading = false;
                match outcome {
                    Ok(report) => {
                        let final_url = report.final_url.clone();
                        recent_to_record = Some(final_url.clone());
                        tab.url_input = final_url.clone();
                        tab.title = if !report.page_title.trim().is_empty() {
                            report.page_title.trim().to_string()
                        } else {
                            extract_host_label(&final_url)
                        };
                        tab.error_message.clear();
                        tab.report = Some(report);
                    }
                    Err(err) => {
                        tab.error_message = err;
                    }
                }
            }
            if let Some(url) = recent_to_record {
                guard.record_recent(url);
            }
            if let Some(ui) = ui_weak.upgrade() {
                sync_browser_ui(&ui, &registry, &guard);
            }
        });
    });
}

#[tokio::main]
async fn main() -> Result<(), slint::PlatformError> {
    let mut reg = ModuleRegistry::new();
    register_default_modules(&mut reg);
    let registry = Arc::new(reg);
    let browser_state = Arc::new(Mutex::new(BrowserState::new()));

    let window = MainWindow::new()?;
    window.set_app_version(version::full_version_label().into());
    if let Ok(guard) = browser_state.lock() {
        sync_browser_ui(&window, &registry, &guard);
    }

    // Light / dark theme toggle (global Theme tokens)
    let win_theme = window.as_weak();
    window.on_toggle_theme(move || {
        if let Some(ui) = win_theme.upgrade() {
            let theme = ui.global::<Theme>();
            theme.set_dark_mode(!theme.get_dark_mode());
        }
    });

    // Track address bar typing in active tab
    let state_edit = Arc::clone(&browser_state);
    let win_edit = window.as_weak();
    window.on_url_edited(move |val| {
        let text = val.to_string();
        if let Ok(mut guard) = state_edit.lock() {
            if let Some(tab) = guard.active_tab_mut() {
                tab.url_input = text.clone();
            }
        }
        if let Some(ui) = win_edit.upgrade() {
            ui.set_is_secure(text.trim().to_ascii_lowercase().starts_with("https://"));
        }
    });

    // Clear active tab URL input
    let win_clear = window.as_weak();
    let reg_clear = Arc::clone(&registry);
    let state_clear = Arc::clone(&browser_state);
    window.on_clear_url(move || {
        if let Ok(mut guard) = state_clear.lock() {
            if let Some(tab) = guard.active_tab_mut() {
                tab.url_input.clear();
                tab.error_message.clear();
            }
            if let Some(ui) = win_clear.upgrade() {
                sync_browser_ui(&ui, &reg_clear, &guard);
            }
        }
    });

    // Clear recent inspections history
    let win_clear_hist = window.as_weak();
    let reg_clear_hist = Arc::clone(&registry);
    let state_clear_hist = Arc::clone(&browser_state);
    window.on_clear_history(move || {
        if let Ok(mut guard) = state_clear_hist.lock() {
            guard.recent_urls.clear();
            if let Some(ui) = win_clear_hist.upgrade() {
                sync_browser_ui(&ui, &reg_clear_hist, &guard);
            }
        }
    });

    // Track active DevTools tab selection per browser tab
    let state_mod = Arc::clone(&browser_state);
    window.on_select_module(move |mod_id| {
        if let Ok(mut guard) = state_mod.lock() {
            if let Some(tab) = guard.active_tab_mut() {
                tab.active_module = mod_id.to_string();
            }
        }
    });

    // Inspect URL in active tab
    let win_inspect = window.as_weak();
    let reg_inspect = Arc::clone(&registry);
    let state_inspect = Arc::clone(&browser_state);
    window.on_inspect_url(move |url| {
        let active_id = state_inspect.lock().map(|g| g.active_tab_id).unwrap_or(1);
        trigger_inspection(
            win_inspect.clone(),
            Arc::clone(&reg_inspect),
            Arc::clone(&state_inspect),
            active_id,
            url.to_string(),
            true,
        );
    });

    // Reload active tab
    let win_reload = window.as_weak();
    let reg_reload = Arc::clone(&registry);
    let state_reload = Arc::clone(&browser_state);
    window.on_reload_tab(move || {
        let target = state_reload.lock().ok().and_then(|g| {
            g.active_tab().map(|t| (t.id, t.url_input.clone()))
        });
        if let Some((tab_id, url)) = target {
            trigger_inspection(
                win_reload.clone(),
                Arc::clone(&reg_reload),
                Arc::clone(&state_reload),
                tab_id,
                url,
                false,
            );
        }
    });

    // History Back
    let win_back = window.as_weak();
    let reg_back = Arc::clone(&registry);
    let state_back = Arc::clone(&browser_state);
    window.on_go_back(move || {
        let target = state_back.lock().ok().and_then(|mut g| {
            let tab = g.active_tab_mut()?;
            if !tab.can_go_back() {
                return None;
            }
            tab.history_index -= 1;
            let url = tab.history[tab.history_index as usize].clone();
            Some((tab.id, url))
        });
        if let Some((tab_id, url)) = target {
            trigger_inspection(
                win_back.clone(),
                Arc::clone(&reg_back),
                Arc::clone(&state_back),
                tab_id,
                url,
                false,
            );
        }
    });

    // History Forward
    let win_fwd = window.as_weak();
    let reg_fwd = Arc::clone(&registry);
    let state_fwd = Arc::clone(&browser_state);
    window.on_go_forward(move || {
        let target = state_fwd.lock().ok().and_then(|mut g| {
            let tab = g.active_tab_mut()?;
            if !tab.can_go_forward() {
                return None;
            }
            tab.history_index += 1;
            let url = tab.history[tab.history_index as usize].clone();
            Some((tab.id, url))
        });
        if let Some((tab_id, url)) = target {
            trigger_inspection(
                win_fwd.clone(),
                Arc::clone(&reg_fwd),
                Arc::clone(&state_fwd),
                tab_id,
                url,
                false,
            );
        }
    });

    // New tab
    let win_new = window.as_weak();
    let reg_new = Arc::clone(&registry);
    let state_new = Arc::clone(&browser_state);
    window.on_new_tab(move || {
        if let Ok(mut guard) = state_new.lock() {
            let id = guard.next_tab_id;
            guard.next_tab_id += 1;
            guard.tabs.push(TabSession::new(id));
            guard.active_tab_id = id;
            if let Some(ui) = win_new.upgrade() {
                sync_browser_ui(&ui, &reg_new, &guard);
            }
        }
    });

    // Switch active tab
    let win_sel = window.as_weak();
    let reg_sel = Arc::clone(&registry);
    let state_sel = Arc::clone(&browser_state);
    window.on_select_tab(move |tab_id| {
        if let Ok(mut guard) = state_sel.lock() {
            if guard.tabs.iter().any(|t| t.id == tab_id) {
                guard.active_tab_id = tab_id;
                if let Some(ui) = win_sel.upgrade() {
                    sync_browser_ui(&ui, &reg_sel, &guard);
                }
            }
        }
    });

    // Close tab
    let win_close = window.as_weak();
    let reg_close = Arc::clone(&registry);
    let state_close = Arc::clone(&browser_state);
    window.on_close_tab(move |tab_id| {
        if let Ok(mut guard) = state_close.lock() {
            if guard.tabs.len() <= 1 {
                return;
            }
            if let Some(pos) = guard.tabs.iter().position(|t| t.id == tab_id) {
                guard.tabs.remove(pos);
                if guard.active_tab_id == tab_id {
                    let fallback = pos.saturating_sub(1);
                    guard.active_tab_id = guard.tabs[fallback].id;
                }
                if let Some(ui) = win_close.upgrade() {
                    sync_browser_ui(&ui, &reg_close, &guard);
                }
            }
        }
    });

    // Export active tab report to JSON
    let state_export = Arc::clone(&browser_state);
    let win_export = window.as_weak();
    window.on_export_json(move || {
        if let Ok(guard) = state_export.lock() {
            if let Some(report) = guard.active_tab().and_then(|t| t.report.as_ref()) {
                if let Ok(json) = serde_json::to_string_pretty(report) {
                    let filename = format!("wedebug-report-v{}.json", version::APP_VERSION);
                    let _ = std::fs::write(&filename, json);
                    if let Some(ui) = win_export.upgrade() {
                        ui.set_status_summary(format!("Exported {}", filename).into());
                    }
                }
            }
        }
    });

    // Attach to local Edge/Chrome/WebView2 remote debugging port (0 MB bundled browser engine)
    let win_cdp = window.as_weak();
    window.on_attach_cdp(move || {
        let port_raw = win_cdp
            .upgrade()
            .map(|ui| ui.get_cdp_port().to_string())
            .unwrap_or_else(|| cdp::DEFAULT_CDP_PORT.to_string());
        let port = match cdp::parse_port(&port_raw) {
            Ok(p) => p,
            Err(err) => {
                if let Some(ui) = win_cdp.upgrade() {
                    ui.set_error_message(err.into());
                }
                return;
            }
        };

        if let Some(ui) = win_cdp.upgrade() {
            ui.set_is_cdp_busy(true);
            ui.set_error_message("".into());
            ui.set_cdp_status(format!("Connecting to 127.0.0.1:{}...", port).into());
        }
        let win_cdp_done = win_cdp.clone();
        tokio::spawn(async move {
            let outcome = cdp::attach_and_capture(port).await;
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = win_cdp_done.upgrade() {
                    ui.set_is_cdp_busy(false);
                    match outcome {
                        Ok(snapshot) => {
                            apply_cdp_snapshot(&ui, &snapshot);
                            ui.set_active_module("console".into());
                        }
                        Err(err) => {
                            ui.set_cdp_status("".into());
                            ui.set_error_message(err.into());
                        }
                    }
                }
            });
        });
    });

    // Detach live CDP status and restore active tab's static HTTP report
    let win_detach = window.as_weak();
    let reg_detach = Arc::clone(&registry);
    let state_detach = Arc::clone(&browser_state);
    window.on_detach_cdp(move || {
        if let Some(ui) = win_detach.upgrade() {
            ui.set_cdp_status("".into());
            if let Ok(guard) = state_detach.lock() {
                sync_browser_ui(&ui, &reg_detach, &guard);
            }
        }
    });

    // Clear visible Console items
    let win_clear_con = window.as_weak();
    window.on_clear_console(move || {
        if let Some(ui) = win_clear_con.upgrade() {
            ui.set_console_items(ModelRc::new(VecModel::from(Vec::<DiagnosticItem>::new())));
        }
    });

    // Evaluate JS expression directly on attached local loopback CDP tab
    let win_eval = window.as_weak();
    window.on_eval_cdp(move |raw_expr| {
        let expr = raw_expr.to_string();
        let port_raw = win_eval
            .upgrade()
            .map(|ui| ui.get_cdp_port().to_string())
            .unwrap_or_else(|| cdp::DEFAULT_CDP_PORT.to_string());
        let port = match cdp::parse_port(&port_raw) {
            Ok(p) => p,
            Err(err) => {
                if let Some(ui) = win_eval.upgrade() {
                    ui.set_error_message(err.into());
                }
                return;
            }
        };

        if let Some(ui) = win_eval.upgrade() {
            ui.set_is_eval_busy(true);
            ui.set_error_message("".into());
        }
        let win_eval_done = win_eval.clone();
        tokio::spawn(async move {
            let outcome = cdp::evaluate_expression(port, &expr).await;
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = win_eval_done.upgrade() {
                    ui.set_is_eval_busy(false);
                    match outcome {
                        Ok(entry) => {
                            let existing = ui.get_console_items();
                            let mut rows: Vec<DiagnosticItem> = Vec::with_capacity(existing.row_count() + 1);
                            rows.push(DiagnosticItem {
                                severity: entry.severity.into(),
                                code: entry.code.into(),
                                message: entry.message.into(),
                                detail: entry.detail.into(),
                            });
                            for i in 0..existing.row_count() {
                                if let Some(item) = existing.row_data(i) {
                                    rows.push(item);
                                }
                            }
                            ui.set_console_items(ModelRc::new(VecModel::from(rows)));
                            ui.set_console_expr("".into());
                        }
                        Err(err) => {
                            ui.set_error_message(err.into());
                        }
                    }
                }
            });
        });
    });

    window.run()
}
