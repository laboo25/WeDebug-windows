use slint::{ModelRc, VecModel};
use crate::app::inspector::InspectionReport;
use crate::core::module::{AssetEntry, DiagnosticEntry, KeyValueEntry};
use crate::registry::ModuleRegistry;
use crate::{AssetRow, DiagnosticItem, KeyValueItem, MainWindow, ModuleNavItem};

pub fn sync_nav_modules(window: &MainWindow, registry: &ModuleRegistry, report: Option<&InspectionReport>) {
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

pub fn apply_report(window: &MainWindow, registry: &ModuleRegistry, report: &InspectionReport) {
    window.set_has_report(true);
    window.set_error_message("".into());
    window.set_page_title(report.page_title.clone().into());
    window.set_final_url(report.final_url.clone().into());
    window.set_metric_status(format!("{}", report.status_code).into());
    window.set_metric_ttfb(format!("{} ms", report.ttfb_ms).into());
    window.set_metric_size(format!("{:.1} KB", report.transfer_bytes as f64 / 1024.0).into());
    window.set_metric_elements(report.dom_element_count.to_string().into());
    window.set_metric_issues(report.issue_count.to_string().into());

    sync_nav_modules(window, registry, Some(report));

    if let Some(m) = report.modules.get("overview") {
        window.set_overview_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("headers") {
        window.set_header_items(to_kv_model(&m.key_values));
    }
    if let Some(m) = report.modules.get("dom") {
        window.set_dom_items(to_kv_model(&m.key_values));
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
