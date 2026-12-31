use std::time::{SystemTime, UNIX_EPOCH};
use slint::{ModelRc, VecModel};
use crate::app::inspector::InspectionReport;
use crate::core::cdp::CdpSnapshot;
use crate::core::module::{AssetEntry, DiagnosticEntry, KeyValueEntry};
use crate::registry::ModuleRegistry;
use crate::{
    AssetRow, BrowserTabItem, DiagnosticItem, ElementNodeItem, KeyValueItem, MainWindow,
    ModuleNavItem, RecentUrlItem,
};

#[derive(Clone)]
pub struct TabSession {
    pub id: i32,
    pub title: String,
    pub url_input: String,
    pub history: Vec<String>,
    pub history_index: isize,
    pub active_module: String,
    pub report: Option<InspectionReport>,
    pub is_loading: bool,
    pub error_message: String,
}

impl TabSession {
    pub fn new(id: i32) -> Self {
        Self {
            id,
            title: "New Tab".to_string(),
            url_input: String::new(),
            history: Vec::new(),
            history_index: -1,
            active_module: "overview".to_string(),
            report: None,
            is_loading: false,
            error_message: String::new(),
        }
    }

    pub fn can_go_back(&self) -> bool {
        self.history_index > 0
    }

    pub fn can_go_forward(&self) -> bool {
        self.history_index >= 0 && (self.history_index as usize) + 1 < self.history.len()
    }
}

const MAX_RECENT_URLS: usize = 8;

#[derive(Clone, Debug)]
pub struct RecentEntry {
    pub url: String,
    pub updated_at: u64,
}

pub fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// Canonical deduplication key so `https://example.com`, `https://example.com/`,
/// `HTTP://www.EXAMPLE.com:80/`, and `#hash` variants collapse into one entry.
pub fn canonical_url_key(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let candidate = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else {
        format!("https://{}", trimmed)
    };
    if let Ok(parsed) = url::Url::parse(&candidate) {
        let host = parsed
            .host_str()
            .unwrap_or("")
            .to_ascii_lowercase()
            .trim_start_matches("www.")
            .to_string();
        let port = match (parsed.scheme(), parsed.port()) {
            ("http", Some(80)) | ("https", Some(443)) | (_, None) => String::new(),
            (_, Some(p)) => format!(":{}", p),
        };
        let path = parsed.path().trim_end_matches('/');
        let query = parsed
            .query()
            .map(|q| format!("?{}", q))
            .unwrap_or_default();
        return format!("{}{}{}{}", host, port, path, query);
    }
    trimmed.trim_end_matches('/').to_ascii_lowercase()
}

pub fn dedup_recent_entries(entries: Vec<RecentEntry>) -> Vec<RecentEntry> {
    let mut seen: Vec<String> = Vec::new();
    let mut unique: Vec<RecentEntry> = Vec::new();
    for entry in entries {
        let trimmed = entry.url.trim().to_string();
        if trimmed.is_empty() {
            continue;
        }
        let key = canonical_url_key(&trimmed);
        if key.is_empty() {
            continue;
        }
        if let Some(pos) = seen.iter().position(|k| k == &key) {
            // Keep the most recently updated entry when duplicates exist
            if entry.updated_at > unique[pos].updated_at {
                unique[pos] = RecentEntry {
                    url: normalize_url(&trimmed),
                    updated_at: entry.updated_at,
                };
            }
        } else {
            seen.push(key);
            unique.push(RecentEntry {
                url: normalize_url(&trimmed),
                updated_at: entry.updated_at,
            });
        }
    }
    unique.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
    unique.truncate(MAX_RECENT_URLS);
    unique
}

pub fn format_relative_time(updated_at: u64, now_secs: u64) -> String {
    if updated_at == 0 || now_secs < updated_at {
        return "Recent".to_string();
    }
    let diff = now_secs - updated_at;
    if diff < 60 {
        "Just now".to_string()
    } else if diff < 3600 {
        format!("{}m ago", diff / 60)
    } else if diff < 86400 {
        format!("{}h ago", diff / 3600)
    } else {
        format!("{}d ago", diff / 86400)
    }
}

pub struct BrowserState {
    pub next_tab_id: i32,
    pub tabs: Vec<TabSession>,
    pub active_tab_id: i32,
    pub recent_urls: Vec<RecentEntry>,
    pub active_cdp_ws_url: Option<String>,
    pub embedded_cdp_port: Option<u16>,
}

impl BrowserState {
    pub fn new() -> Self {
        Self {
            next_tab_id: 2,
            tabs: vec![TabSession::new(1)],
            active_tab_id: 1,
            recent_urls: Vec::new(),
            active_cdp_ws_url: None,
            embedded_cdp_port: None,
        }
    }

    pub fn record_recent(&mut self, url: String) {
        let normalized = normalize_url(&url);
        let key = canonical_url_key(&normalized);
        if key.is_empty() {
            return;
        }
        self.recent_urls
            .retain(|entry| canonical_url_key(&entry.url) != key);
        self.recent_urls.insert(
            0,
            RecentEntry {
                url: normalized,
                updated_at: now_unix_secs(),
            },
        );
        self.recent_urls.truncate(MAX_RECENT_URLS);
    }

    pub fn active_tab(&self) -> Option<&TabSession> {
        self.tabs.iter().find(|t| t.id == self.active_tab_id).or_else(|| self.tabs.first())
    }

    pub fn active_tab_mut(&mut self) -> Option<&mut TabSession> {
        let target_id = self.active_tab_id;
        self.tabs.iter_mut().find(|t| t.id == target_id)
    }

    pub fn tab_mut(&mut self, id: i32) -> Option<&mut TabSession> {
        self.tabs.iter_mut().find(|t| t.id == id)
    }
}

pub fn extract_host_label(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return "New Tab".to_string();
    }
    let candidate = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else {
        format!("https://{}", trimmed)
    };
    if let Ok(parsed) = url::Url::parse(&candidate) {
        if let Some(host) = parsed.host_str() {
            return host.trim_start_matches("www.").to_string();
        }
    }
    trimmed.to_string()
}

pub fn normalize_url(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else {
        format!("https://{}", trimmed)
    }
}

pub fn sync_nav_modules(
    window: &MainWindow,
    registry: &ModuleRegistry,
    report: Option<&InspectionReport>,
) {
    let items: Vec<ModuleNavItem> = registry
        .list_meta()
        .into_iter()
        .map(|meta| {
            let count = report
                .and_then(|r| r.modules.get(&meta.id))
                .map(|m| m.count_label.clone())
                .unwrap_or_default();
            ModuleNavItem {
                id: meta.id.into(),
                label: meta.label.into(),
                group: meta.group.into(),
                count: count.into(),
            }
        })
        .collect();

    window.set_nav_modules(ModelRc::new(VecModel::from(items)));
}

pub fn sync_browser_ui(window: &MainWindow, registry: &ModuleRegistry, state: &BrowserState) {
    let tab_models: Vec<BrowserTabItem> = state
        .tabs
        .iter()
        .map(|t| BrowserTabItem {
            id: t.id,
            title: t.title.clone().into(),
            url: t.url_input.clone().into(),
            active: t.id == state.active_tab_id,
            loading: t.is_loading,
        })
        .collect();
    window.set_browser_tabs(ModelRc::new(VecModel::from(tab_models)));

    let now_secs = now_unix_secs();
    let recent_models: Vec<RecentUrlItem> = state
        .recent_urls
        .iter()
        .map(|entry| RecentUrlItem {
            url: entry.url.clone().into(),
            host: extract_host_label(&entry.url).into(),
            updated: format_relative_time(entry.updated_at, now_secs).into(),
        })
        .collect();
    window.set_recent_urls(ModelRc::new(VecModel::from(recent_models)));

    if let Some(tab) = state.active_tab() {
        window.set_target_url(tab.url_input.clone().into());
        window.set_active_module(tab.active_module.clone().into());
        window.set_is_loading(tab.is_loading);
        window.set_error_message(tab.error_message.clone().into());
        window.set_can_go_back(tab.can_go_back());
        window.set_can_go_forward(tab.can_go_forward());
        window.set_is_secure(tab.url_input.trim().to_ascii_lowercase().starts_with("https://"));

        if let Some(report) = tab.report.as_ref() {
            apply_report(window, registry, report);
        } else {
            clear_report_view(window, registry);
        }
    }
}

fn clear_report_view(window: &MainWindow, registry: &ModuleRegistry) {
    window.set_has_report(false);
    window.set_page_title("".into());
    window.set_final_url("".into());
    window.set_metric_status("—".into());
    window.set_status_code(0);
    window.set_metric_ttfb("—".into());
    window.set_metric_size("—".into());
    window.set_metric_elements("—".into());
    window.set_metric_issues("—".into());
    window.set_issue_count(0);
    window.set_cdp_status("".into());
    window.set_selected_element_index(-1);
    window.set_selected_element_selector("".into());
    window.set_selected_element_detail("".into());
    window.set_has_preview_image(false);
    window.set_preview_note("".into());
    window.set_element_nodes(ModelRc::new(VecModel::from(Vec::<ElementNodeItem>::new())));
    sync_nav_modules(window, registry, None);
}

pub fn apply_report(window: &MainWindow, registry: &ModuleRegistry, report: &InspectionReport) {
    window.set_has_report(true);
    window.set_error_message("".into());
    window.set_page_title(report.page_title.clone().into());
    window.set_final_url(report.final_url.clone().into());
    window.set_metric_status(format!("{}", report.status_code).into());
    window.set_status_code(report.status_code as i32);
    window.set_metric_ttfb(format!("{} ms", report.ttfb_ms).into());
    window.set_metric_size(format!("{:.1} KB", report.transfer_bytes as f64 / 1024.0).into());
    window.set_metric_elements(report.dom_element_count.to_string().into());
    window.set_metric_issues(report.issue_count.to_string().into());
    window.set_issue_count(report.issue_count as i32);

    sync_nav_modules(window, registry, Some(report));

    if let Some(m) = report.modules.get("overview") {
        window.set_overview_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("elements") {
        window.set_elements_items(to_kv_model(&m.key_values));
        window.set_element_nodes(to_element_nodes_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("console") {
        window.set_console_items(to_diag_model(&m.diagnostics));
    }
    if let Some(m) = report.modules.get("network") {
        window.set_network_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("cookies") {
        window.set_cookies_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("storage") {
        window.set_storage_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("assets") {
        window.set_asset_items(to_asset_model(&m.assets));
    }
    if let Some(m) = report.modules.get("diagnostics") {
        window.set_diagnostic_items(to_diag_model(&m.diagnostics));
    }
    if let Some(m) = report.modules.get("performance") {
        window.set_performance_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("react-toolkit") {
        window.set_react_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("redux-toolkit") {
        window.set_redux_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("lightroom-tools") {
        window.set_lightroom_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("server-debug") {
        window.set_server_items(to_kv_model(&m.key_values));
    }
}

pub fn apply_cdp_snapshot(window: &MainWindow, snap: &CdpSnapshot) {
    window.set_has_report(true);
    window.set_error_message("".into());
    if !snap.target_title.is_empty() {
        window.set_page_title(snap.target_title.clone().into());
    }
    if !snap.target_url.is_empty() {
        window.set_final_url(snap.target_url.clone().into());
        window.set_target_url(snap.target_url.clone().into());
    }
    if !snap.elements_entries.is_empty() {
        window.set_elements_items(to_kv_model(&snap.elements_entries));
        window.set_element_nodes(to_element_nodes_model(&snap.elements_entries));
    }
    if !snap.console_entries.is_empty() {
        window.set_console_items(to_diag_model(&snap.console_entries));
    }
    if !snap.network_entries.is_empty() {
        window.set_network_items(to_kv_model(&snap.network_entries));
    }
    if !snap.cookie_entries.is_empty() {
        window.set_cookies_items(to_kv_model(&snap.cookie_entries));
    }
    if !snap.storage_entries.is_empty() {
        window.set_storage_items(to_kv_model(&snap.storage_entries));
    }
    let status_label = if snap.target_origin.is_empty() {
        format!("Live CDP: {}", snap.target_title)
    } else {
        format!("Live CDP: {} ({})", snap.target_title, snap.target_origin)
    };
    window.set_cdp_status(status_label.into());
}

fn to_kv_model(rows: &[KeyValueEntry]) -> ModelRc<KeyValueItem> {
    let mapped: Vec<KeyValueItem> = rows
        .iter()
        .map(|r| KeyValueItem {
            key: r.key.clone().into(),
            value: r.value.clone().into(),
            note: r.note.clone().into(),
        })
        .collect();
    ModelRc::new(VecModel::from(mapped))
}

fn to_asset_model(rows: &[AssetEntry]) -> ModelRc<AssetRow> {
    let mapped: Vec<AssetRow> = rows
        .iter()
        .map(|r| AssetRow {
            kind: r.kind.clone().into(),
            url: r.url.clone().into(),
            detail: r.detail.clone().into(),
        })
        .collect();
    ModelRc::new(VecModel::from(mapped))
}

fn to_diag_model(rows: &[DiagnosticEntry]) -> ModelRc<DiagnosticItem> {
    let mapped: Vec<DiagnosticItem> = rows
        .iter()
        .map(|r| DiagnosticItem {
            severity: r.severity.clone().into(),
            code: r.code.clone().into(),
            message: r.message.clone().into(),
            detail: r.detail.clone().into(),
        })
        .collect();
    ModelRc::new(VecModel::from(mapped))
}

fn extract_attr_value(attrs: &str, name: &str) -> String {
    let needle = format!("{}=\"", name);
    if let Some(idx) = attrs.find(&needle) {
        let rest = &attrs[idx + needle.len()..];
        if let Some(end) = rest.find('"') {
            return rest[..end].to_string();
        }
    }
    String::new()
}

fn to_element_nodes_model(rows: &[KeyValueEntry]) -> ModelRc<ElementNodeItem> {
    let mut nodes = Vec::new();
    for r in rows {
        // Keep only actual DOM outline nodes in the clickable tree (meta/heading/count stay in summary)
        if !r.note.starts_with("DOM Node") && !r.note.starts_with("Depth ") {
            continue;
        }
        let leading_spaces = r.key.chars().take_while(|c| *c == ' ').count();
        let depth = (leading_spaces / 2).min(8) as i32;
        let trimmed_key = r.key.trim();
        let tag = trimmed_key
            .trim_start_matches('<')
            .trim_end_matches('>')
            .to_string();
        let id = extract_attr_value(&r.value, "id");
        let class_name = extract_attr_value(&r.value, "class");
        let selector = if !id.is_empty() {
            format!("{}#{}", tag, id)
        } else if let Some(first_cls) = class_name.split_whitespace().next() {
            format!("{}.{}", tag, first_cls)
        } else if tag.is_empty() {
            trimmed_key.to_string()
        } else {
            tag.clone()
        };
        let text_preview = r
            .note
            .strip_prefix("DOM Node · ")
            .unwrap_or("")
            .to_string();
        let idx = nodes.len() as i32;
        nodes.push(ElementNodeItem {
            index: idx,
            tag: tag.into(),
            id: id.into(),
            class_name: class_name.into(),
            attributes: r.value.clone().into(),
            text_preview: text_preview.into(),
            depth,
            selector: selector.into(),
        });
    }
    ModelRc::new(VecModel::from(nodes))
}
