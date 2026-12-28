use scraper::Selector;
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct NetworkModule;

const SECURITY_KEYS: &[&str] = &[
    "content-security-policy",
    "strict-transport-security",
    "x-content-type-options",
    "x-frame-options",
    "referrer-policy",
    "permissions-policy",
    "cross-origin-opener-policy",
];

impl DebugModule for NetworkModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "network".into(),
            label: "Network".into(),
            group: "Inspector".into(),
            description: "Redirects, document & subresource requests, and HTTP response headers.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let mut rows: Vec<KeyValueEntry> = Vec::new();

        // Primary document request
        rows.push(KeyValueEntry {
            key: format!("HTTP {} · {}", ctx.status_code, ctx.protocol),
            value: ctx.final_url.to_string(),
            note: format!("Document · {} ms", ctx.total_ms),
        });

        // Redirect chain
        for (idx, hop) in ctx.redirect_chain.iter().enumerate() {
            rows.push(KeyValueEntry {
                key: format!("Redirect #{}", idx + 1),
                value: hop.clone(),
                note: "Redirect".into(),
            });
        }

        // Discovered subresources referenced in HTML
        let resource_selectors = [
            ("script[src]", "src", "Script"),
            ("link[rel='stylesheet'][href]", "href", "Stylesheet"),
            ("img[src]", "src", "Image"),
        ];
        for (query, attr, label) in resource_selectors {
            if let Ok(sel) = Selector::parse(query) {
                for el in ctx.document.select(&sel).take(20) {
                    if let Some(raw) = el.value().attr(attr) {
                        let resolved = ctx
                            .final_url
                            .join(raw)
                            .map(|u| u.to_string())
                            .unwrap_or_else(|_| raw.to_string());
                        rows.push(KeyValueEntry {
                            key: label.into(),
                            value: resolved,
                            note: "Referenced".into(),
                        });
                    }
                }
            }
        }

        // Raw HTTP response headers categorized
        for (k, v) in ctx.headers {
            let lower = k.to_ascii_lowercase();
            let note = if SECURITY_KEYS.contains(&lower.as_str()) {
                "Security Header"
            } else if lower.contains("cache") || lower == "etag" || lower == "expires" {
                "Cache Header"
            } else if lower.starts_with("content-") {
                "Payload Header"
            } else {
                "Header"
            };
            rows.push(KeyValueEntry {
                key: k.clone(),
                value: v.clone(),
                note: note.into(),
            });
        }

        ModuleOutput {
            module_id: "network".into(),
            count_label: format!("{}", rows.len()),
            key_values: rows,
            ..Default::default()
        }
    }
}
