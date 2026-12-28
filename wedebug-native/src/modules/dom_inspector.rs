use scraper::Selector;
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct ElementsModule;

impl DebugModule for ElementsModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "elements".into(),
            label: "Elements".into(),
            group: "Inspector".into(),
            description: "DOM outline, meta tags, heading structure, and element counts.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let all_sel = Selector::parse("*").expect("valid selector");
        let meta_sel = Selector::parse("meta").expect("valid selector");
        let heading_sel = Selector::parse("h1, h2, h3, h4, h5, h6").expect("valid selector");
        let landmark_sel =
            Selector::parse("html, head, body, header, nav, main, section, article, aside, footer, form")
                .expect("valid selector");

        let total_elements = ctx.document.select(&all_sel).count();
        let mut rows = vec![KeyValueEntry {
            key: "Total Elements".into(),
            value: total_elements.to_string(),
            note: "DOM Count".into(),
        }];

        // Structural outline tags
        for el in ctx.document.select(&landmark_sel).take(40) {
            let tag = el.value().name();
            let mut summary_parts = Vec::new();
            if let Some(id) = el.value().attr("id") {
                summary_parts.push(format!("#{}", id));
            }
            if let Some(cls) = el.value().attr("class") {
                let first = cls.split_whitespace().take(3).collect::<Vec<_>>().join(".");
                if !first.is_empty() {
                    summary_parts.push(format!(".{}", first));
                }
            }
            let detail = if summary_parts.is_empty() {
                "landmark".into()
            } else {
                summary_parts.join(" ")
            };
            rows.push(KeyValueEntry {
                key: format!("<{}>", tag),
                value: detail,
                note: "DOM Node".into(),
            });
        }

        // Document meta tags
        for meta in ctx.document.select(&meta_sel).take(32) {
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

        // Heading hierarchy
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
            module_id: "elements".into(),
            count_label: format!("{}", total_elements),
            key_values: rows,
            ..Default::default()
        }
    }
}
