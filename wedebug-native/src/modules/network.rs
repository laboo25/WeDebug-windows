use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct HeadersModule;

const SECURITY_KEYS: &[&str] = &[
    "content-security-policy",
    "strict-transport-security",
    "x-content-type-options",
    "x-frame-options",
    "referrer-policy",
    "permissions-policy",
    "cross-origin-opener-policy",
];

impl DebugModule for HeadersModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "headers".into(),
            label: "Headers".into(),
            group: "Inspector".into(),
            description: "Raw HTTP response headers categorized by role.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let key_values = ctx
            .headers
            .iter()
            .map(|(k, v)| {
                let lower = k.to_ascii_lowercase();
                let note = if SECURITY_KEYS.contains(&lower.as_str()) {
                    "Security"
                } else if lower.contains("cache") || lower == "etag" || lower == "expires" {
                    "Caching"
                } else if lower.starts_with("content-") {
                    "Payload"
                } else {
                    "General"
                };
                KeyValueEntry {
                    key: k.clone(),
                    value: v.clone(),
                    note: note.into(),
                }
            })
            .collect::<Vec<_>>();

        ModuleOutput {
            module_id: "headers".into(),
            count_label: format!("{}", key_values.len()),
            key_values,
            ..Default::default()
        }
    }
}
