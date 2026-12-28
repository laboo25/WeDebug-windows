use scraper::Selector;
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct StorageModule;

impl DebugModule for StorageModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "storage".into(),
            label: "Storage".into(),
            group: "Inspector".into(),
            description: "Client-side storage API usage, manifest, service worker, and live CDP keys.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let lower_html = ctx.raw_html.to_ascii_lowercase();
        let has_local = lower_html.contains("localstorage");
        let has_session = lower_html.contains("sessionstorage");
        let has_idb = lower_html.contains("indexeddb");
        let has_caches = lower_html.contains("caches.open") || lower_html.contains("caches.match");
        let has_doc_cookie = lower_html.contains("document.cookie");
        let has_sw = lower_html.contains("serviceworker.register");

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

        let rows = vec![
            KeyValueEntry {
                key: "localStorage".into(),
                value: if has_local { "Referenced in inline HTML/JS" } else { "Not detected statically" }.into(),
                note: "Static Scan".into(),
            },
            KeyValueEntry {
                key: "sessionStorage".into(),
                value: if has_session { "Referenced in inline HTML/JS" } else { "Not detected statically" }.into(),
                note: "Static Scan".into(),
            },
            KeyValueEntry {
                key: "IndexedDB".into(),
                value: if has_idb { "Referenced in inline HTML/JS" } else { "Not detected statically" }.into(),
                note: "Static Scan".into(),
            },
            KeyValueEntry {
                key: "Cache Storage".into(),
                value: if has_caches { "Referenced in inline HTML/JS" } else { "Not detected statically" }.into(),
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
            KeyValueEntry {
                key: "Live Keys".into(),
                value: "Click Attach CDP (127.0.0.1:9222) to read live localStorage/sessionStorage keys.".into(),
                note: "CDP Attach".into(),
            },
        ];

        let detected_count = [has_local, has_session, has_idb, has_caches, has_doc_cookie, has_sw]
            .into_iter()
            .filter(|b| *b)
            .count()
            + usize::from(manifest_url != "Not declared");

        ModuleOutput {
            module_id: "storage".into(),
            count_label: format!("{}", detected_count),
            key_values: rows,
            ..Default::default()
        }
    }
}
