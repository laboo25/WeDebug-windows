use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct CookiesModule;

impl DebugModule for CookiesModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "cookies".into(),
            label: "Cookies".into(),
            group: "Inspector".into(),
            description: "Parsed Set-Cookie security flags with values redacted for safety.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let mut rows: Vec<KeyValueEntry> = Vec::new();
        let is_https = ctx.final_url.scheme() == "https";

        for (k, v) in ctx.headers {
            if !k.eq_ignore_ascii_case("set-cookie") {
                continue;
            }
            let parts: Vec<&str> = v.split(';').map(str::trim).collect();
            let Some(pair) = parts.first() else {
                continue;
            };
            let (name, raw_val) = pair.split_once('=').unwrap_or((pair, ""));
            let redacted = format!("[redacted, {} chars]", raw_val.chars().count());

            let lower_attrs: Vec<String> = parts[1..].iter().map(|p| p.to_ascii_lowercase()).collect();
            let has_secure = lower_attrs.iter().any(|p| p == "secure");
            let has_httponly = lower_attrs.iter().any(|p| p == "httponly");
            let same_site = lower_attrs
                .iter()
                .find_map(|p| p.strip_prefix("samesite="))
                .unwrap_or("unspecified");

            let mut warnings = Vec::new();
            if is_https && !has_secure {
                warnings.push("missing Secure");
            }
            if !has_httponly {
                warnings.push("missing HttpOnly");
            }
            if same_site == "none" && !has_secure {
                warnings.push("SameSite=None requires Secure");
            }

            let note = if warnings.is_empty() {
                format!("Secure · HttpOnly · SameSite={}", same_site)
            } else {
                format!("SameSite={} · {}", same_site, warnings.join(", "))
            };

            rows.push(KeyValueEntry {
                key: name.trim().to_string(),
                value: redacted,
                note,
            });
        }

        let count_label = rows.len().to_string();
        if rows.is_empty() {
            rows.push(KeyValueEntry {
                key: "Set-Cookie".into(),
                value: "No Set-Cookie headers returned by this HTTP response.".into(),
                note: "Use Attach CDP for live cookies".into(),
            });
        }

        ModuleOutput {
            module_id: "cookies".into(),
            count_label,
            key_values: rows,
            ..Default::default()
        }
    }
}
