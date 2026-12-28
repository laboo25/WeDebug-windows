use scraper::Selector;
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct PerformanceModule;

impl DebugModule for PerformanceModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "performance".into(),
            label: "Performance".into(),
            group: "Inspector".into(),
            description: "Latency, transfer weight, compression, and render-blocking assets.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let all_sel = Selector::parse("*").expect("valid selector");
        let block_script_sel =
            Selector::parse("head script[src]:not([defer]):not([async]):not([type='module'])")
                .expect("valid selector");
        let css_sel = Selector::parse("link[rel~='stylesheet'][href]").expect("valid selector");

        let dom_nodes = ctx.document.select(&all_sel).count();
        let blocking_scripts = ctx.document.select(&block_script_sel).count();
        let stylesheets = ctx.document.select(&css_sel).count();
        let kb = (ctx.content_length_bytes as f64) / 1024.0;

        let rows = vec![
            KeyValueEntry {
                key: "Time to First Byte".into(),
                value: format!("{} ms", ctx.ttfb_ms),
                note: if ctx.ttfb_ms < 400 { "Fast" } else { "Slow" }.into(),
            },
            KeyValueEntry {
                key: "Total Fetch Time".into(),
                value: format!("{} ms", ctx.total_ms),
                note: "Round-trip".into(),
            },
            KeyValueEntry {
                key: "HTML Transfer Size".into(),
                value: format!("{:.1} KB ({} bytes)", kb, ctx.content_length_bytes),
                note: "Document".into(),
            },
            KeyValueEntry {
                key: "Content Encoding".into(),
                value: if ctx.content_encoding.is_empty() {
                    "none".into()
                } else {
                    ctx.content_encoding.to_string()
                },
                note: "Compression".into(),
            },
            KeyValueEntry {
                key: "DOM Element Count".into(),
                value: dom_nodes.to_string(),
                note: if dom_nodes < 1500 { "Healthy" } else { "Heavy" }.into(),
            },
            KeyValueEntry {
                key: "Blocking Scripts".into(),
                value: blocking_scripts.to_string(),
                note: "In <head>".into(),
            },
            KeyValueEntry {
                key: "External Stylesheets".into(),
                value: stylesheets.to_string(),
                note: "CSS".into(),
            },
        ];

        ModuleOutput {
            module_id: "performance".into(),
            count_label: format!("{}ms", ctx.ttfb_ms),
            key_values: rows,
            ..Default::default()
        }
    }
}
