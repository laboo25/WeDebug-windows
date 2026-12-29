use scraper::{ElementRef, Node, Selector};
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct ElementsModule;

const MAX_TREE_NODES: usize = 220;
const MAX_DEPTH: usize = 8;

fn should_skip_children(tag: &str) -> bool {
    matches!(tag, "script" | "style" | "svg" | "path" | "noscript")
}

fn own_text_preview(el: ElementRef<'_>) -> String {
    let mut text = String::new();
    for child in el.children() {
        if let Node::Text(t) = child.value() {
            let trimmed = t.text.trim();
            if !trimmed.is_empty() {
                if !text.is_empty() {
                    text.push(' ');
                }
                text.push_str(trimmed);
                if text.chars().count() >= 64 {
                    break;
                }
            }
        }
    }
    text.chars().take(64).collect()
}

fn walk_dom_tree(el: ElementRef<'_>, depth: usize, out: &mut Vec<KeyValueEntry>) {
    if out.len() >= MAX_TREE_NODES || depth > MAX_DEPTH {
        return;
    }

    let tag = el.value().name().to_ascii_lowercase();
    let indent = "  ".repeat(depth);

    let mut attr_parts = Vec::new();
    if let Some(id) = el.value().attr("id").map(str::trim).filter(|s| !s.is_empty()) {
        attr_parts.push(format!("id=\"{}\"", id));
    }
    if let Some(cls) = el.value().attr("class").map(str::trim).filter(|s| !s.is_empty()) {
        let short_cls = cls.split_whitespace().take(3).collect::<Vec<_>>().join(" ");
        if !short_cls.is_empty() {
            attr_parts.push(format!("class=\"{}\"", short_cls));
        }
    }
    for (k, v) in el.value().attrs() {
        if attr_parts.len() >= 5 {
            break;
        }
        if k == "id" || k == "class" {
            continue;
        }
        if matches!(
            k,
            "href" | "src" | "type" | "name" | "alt" | "role" | "aria-label" | "rel" | "placeholder"
        ) {
            let short_v: String = v.chars().take(48).collect();
            attr_parts.push(format!("{}=\"{}\"", k, short_v));
        }
    }

    let preview = if should_skip_children(&tag) {
        String::new()
    } else {
        own_text_preview(el)
    };

    let attrs_str = if attr_parts.is_empty() {
        "—".to_string()
    } else {
        attr_parts.join(" ")
    };

    let note = if preview.is_empty() {
        format!("DOM Node · d{}", depth)
    } else {
        format!("DOM Node · {}", preview)
    };

    out.push(KeyValueEntry {
        key: format!("{}<{}>", indent, tag),
        value: attrs_str,
        note,
    });

    if should_skip_children(&tag) {
        return;
    }

    for child in el.children() {
        if let Some(child_el) = ElementRef::wrap(child) {
            walk_dom_tree(child_el, depth + 1, out);
        }
    }
}

impl DebugModule for ElementsModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "elements".into(),
            label: "Elements".into(),
            group: "Inspector".into(),
            description: "Recursive DOM tree outline, meta tags, heading structure, and element counts.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let all_sel = Selector::parse("*").expect("valid selector");
        let meta_sel = Selector::parse("meta").expect("valid selector");
        let heading_sel = Selector::parse("h1, h2, h3, h4, h5, h6").expect("valid selector");

        let total_elements = ctx.document.select(&all_sel).count();
        let mut rows = Vec::new();

        // Recursive real DOM tree starting at <html>
        walk_dom_tree(ctx.document.root_element(), 0, &mut rows);

        rows.push(KeyValueEntry {
            key: "Total Elements".into(),
            value: total_elements.to_string(),
            note: "DOM Count".into(),
        });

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
