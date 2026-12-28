use scraper::Selector;
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct DomInspectorModule;

impl DebugModule for DomInspectorModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "dom".into(),
            label: "DOM & Meta".into(),
            group: "Inspector".into(),
            description: "Heading outline, meta tags, and element totals.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let all_sel = Selector::parse("*").expect("valid selector");
        let meta_sel = Selector::parse("meta").expect("valid selector");
        let heading_sel = Selector::parse("h1, h2, h3, h4, h5, h6").expect("valid selector");

        let total_elements = ctx.document.select(&all_sel).count();
        let mut rows = vec![KeyValueEntry {
            key: "Total Elements".into(),
            value: total_elements.to_string(),
            note: "DOM Count".into(),
        }];

        for meta in ctx.document.select(&meta_sel) {
            let name = meta
                .value()
                .attr("name")
                .or_else(|| meta.value().attr("property"))
                .or_else(|| meta.value().attr("http-equiv"))
                .or_else(|| meta.value().attr("charset").map(|_| "charset"));
            let content = meta
                .value()
                .attr("content")
                .or_else(|| meta.value().attr("charset"))
                .unwrap_or("");
            if let Some(key) = name {
                rows.push(KeyValueEntry {
                    key: format!("meta[{}]", key),
                    value: content.to_string(),
                    note: "Meta".into(),
                });
            }
        }

        for heading in ctx.document.select(&heading_sel).take(24) {
            let tag = heading.value().name().to_uppercase();
            let text = heading.text().collect::<String>().trim().to_string();
            if !text.is_empty() {
                rows.push(KeyValueEntry {
                    key: tag,
                    value: text,
                    note: "Heading".into(),
                });
            }
        }

        ModuleOutput {
            module_id: "dom".into(),
            count_label: format!("{}", total_elements),
            key_values: rows,
            ..Default::default()
        }
    }
}
