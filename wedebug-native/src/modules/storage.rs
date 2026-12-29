use std::collections::BTreeSet;
use scraper::Selector;
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct StorageModule;

fn extract_storage_keys(inline_js: &str) -> Vec<String> {
    let mut keys = BTreeSet::new();
    let patterns = [
        "localStorage.getItem(",
        "localStorage.setItem(",
        "localStorage.removeItem(",
        "sessionStorage.getItem(",
        "sessionStorage.setItem(",
        "sessionStorage.removeItem(",
    ];

    for pat in patterns {
        let mut rest = inline_js;
        while let Some(idx) = rest.find(pat) {
            let after = rest[idx + pat.len()..].trim_start();
            let mut chars = after.chars();
            if let Some(quote @ ('\'' | '"' | '`')) = chars.next() {
                let candidate: String = chars.take_while(|c| *c != quote).take(64).collect();
                if !candidate.is_empty() {
                    keys.insert(candidate);
                    if keys.len() >= 24 {
                        return keys.into_iter().collect();
                    }
                }
            }
            rest = &rest[idx + pat.len()..];
        }
    }

    keys.into_iter().collect()
}

impl DebugModule for StorageModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "storage".into(),
            label: "Storage".into(),
            group: "Inspector".into(),
            description: "Client-side storage API usage, literal referenced keys, manifest, service worker, and live CDP keys.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let script_sel = Selector::parse("script:not([src])").expect("valid selector");
        let inline_js: String = ctx
            .document
            .select(&script_sel)
            .map(|el| el.text().collect::<String>())
            .collect::<Vec<_>>()
            .join("\n");

        let lower_js = inline_js.to_ascii_lowercase();
        let has_local = lower_js.contains("localstorage");
        let has_session = lower_js.contains("sessionstorage");
        let has_idb = lower_js.contains("indexeddb");
        let has_caches = lower_js.contains("caches.open") || lower_js.contains("caches.match") || lower_js.contains("window.caches");
        let has_doc_cookie = lower_js.contains("document.cookie");
        let has_sw = lower_js.contains("serviceworker.register");

        let referenced_keys = extract_storage_keys(&inline_js);

        let manifest_url = Selector::parse("link[rel='manifest']")
            .ok()
            .and_then(|sel| ctx.document.select(&sel).next())
            .and_then(|el| el.value().attr("href"))
            .unwrap_or("Not declared");

        let set_cookie_count = ctx
            .headers
            .iter()
            .filter(|(k, _)| k.eq_ignore_ascii_case("set-cookie"))
            .count();

        let mut rows = vec![
            KeyValueEntry {
                key: "localStorage".into(),
                value: if has_local { "Referenced in inline script" } else { "Not detected statically" }.into(),
                note: "Static Scan".into(),
            },
            KeyValueEntry {
                key: "sessionStorage".into(),
                value: if has_session { "Referenced in inline script" } else { "Not detected statically" }.into(),
                note: "Static Scan".into(),
            },
            KeyValueEntry {
                key: "IndexedDB".into(),
                value: if has_idb { "Referenced in inline script" } else { "Not detected statically" }.into(),
                note: "Static Scan".into(),
            },
            KeyValueEntry {
                key: "Cache Storage".into(),
                value: if has_caches { "Referenced in inline script" } else { "Not detected statically" }.into(),
                note: "Static Scan".into(),
            },
            KeyValueEntry {
                key: "document.cookie".into(),
                value: if has_doc_cookie { "Accessed in inline script" } else { "Not detected statically" }.into(),
                note: "Static Scan".into(),
            },
            KeyValueEntry {
                key: "Service Worker".into(),
                value: if has_sw { "Registration call found" } else { "Not detected statically" }.into(),
                note: "PWA".into(),
            },
            KeyValueEntry {
                key: "Web App Manifest".into(),
                value: manifest_url.to_string(),
                note: "PWA".into(),
            },
            KeyValueEntry {
                key: "Set-Cookie Headers".into(),
                value: format!("{} header(s)", set_cookie_count),
                note: "HTTP".into(),
            },
        ];

        for key_name in &referenced_keys {
            rows.push(KeyValueEntry {
                key: key_name.clone(),
                value: "Referenced in inline script".into(),
                note: "Key Ref".into(),
            });
        }

        rows.push(KeyValueEntry {
            key: "Live Origin Storage".into(),
            value: "Click Attach CDP (Console or Remote tab) to read live localStorage, sessionStorage, IndexedDB, Cache & Quota.".into(),
            note: "CDP Attach".into(),
        });

        let detected_count = [has_local, has_session, has_idb, has_caches, has_doc_cookie, has_sw]
            .into_iter()
            .filter(|b| *b)
            .count()
            + referenced_keys.len()
            + usize::from(manifest_url != "Not declared");

        ModuleOutput {
            module_id: "storage".into(),
            count_label: format!("{}", detected_count),
            key_values: rows,
            ..Default::default()
        }
    }
}
