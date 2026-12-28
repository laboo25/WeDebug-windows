#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app;
mod core;
mod modules;
mod registry;

use std::sync::{Arc, Mutex};
use slint::ComponentHandle;

use app::inspector::{run_inspection, InspectionReport};
use app::state::{apply_report, sync_nav_modules};
use core::version;
use modules::register_default_modules;
use registry::ModuleRegistry;

slint::include_modules!();

#[tokio::main]
async fn main() -> Result<(), slint::PlatformError> {
    let mut reg = ModuleRegistry::new();
    register_default_modules(&mut reg);
    let registry = Arc::new(reg);
    let latest_report: Arc<Mutex<Option<InspectionReport>>> = Arc::new(Mutex::new(None));

    let window = MainWindow::new()?;
    window.set_app_version(version::full_version_label().into());
    sync_nav_modules(&window, &registry, None);

    // Toggle global light / dark theme tokens in ui/styles/global.slint
    let win_theme = window.as_weak();
    window.on_toggle_theme(move || {
        if let Some(ui) = win_theme.upgrade() {
            let theme = ui.global::<Theme>();
            theme.set_dark_mode(!theme.get_dark_mode());
        }
    });

    // Run live inspection across all registered modules on Tokio runtime
    let win_inspect = window.as_weak();
    let reg_inspect = Arc::clone(&registry);
    let report_slot = Arc::clone(&latest_report);
    window.on_inspect_url(move |url| {
        let Some(ui) = win_inspect.upgrade() else { return };
        ui.set_is_loading(true);
        ui.set_error_message("".into());

        let url_str = url.to_string();
        let ui_handle = win_inspect.clone();
        let reg_ref = Arc::clone(&reg_inspect);
        let slot_ref = Arc::clone(&report_slot);

        tokio::spawn(async move {
            let outcome = run_inspection(&reg_ref, &url_str).await;
            let _ = slint::invoke_from_event_loop(move || {
                let Some(ui) = ui_handle.upgrade() else { return };
                ui.set_is_loading(false);
                match outcome {
                    Ok(report) => {
                        if let Ok(mut guard) = slot_ref.lock() {
                            *guard = Some(report.clone());
                        }
                        apply_report(&ui, &reg_ref, &report);
                    }
                    Err(err) => {
                        ui.set_error_message(err.into());
                    }
                }
            });
        });
    });

    // Export latest inspection report to a local JSON file
    let report_export = Arc::clone(&latest_report);
    let win_export = window.as_weak();
    window.on_export_json(move || {
        if let Ok(guard) = report_export.lock() {
            if let Some(report) = guard.as_ref() {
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

    window.run()
}
