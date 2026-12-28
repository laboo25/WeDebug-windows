use scraper::Selector;
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct ReactToolkitModule;

impl DebugModule for ReactToolkitModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "react-toolkit".into(),
            label: "React Toolkit".into(),
            group: "Inspector".into(),
            description: "Framework detection, hydration roots, bundle scripts, and SSR signals.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let html = ctx.raw_html;
        let mut detected = Vec::new();
        let checks = [
            ("React", html.contains("__react") || html.contains("data-reactroot") || html.contains("react-dom") || html.contains("__NEXT_DATA__")),
            ("Next.js", html.contains("__NEXT_DATA__") || html.contains("/_next/static")),
            ("Vite", html.contains("@vite/client") || html.contains("/assets/index-")),
            ("Vue / Nuxt", html.contains("__NUXT__") || html.contains("data-v-") || html.contains("id=\"__nuxt\"")),
            ("Svelte / SvelteKit", html.contains("__sveltekit") || html.contains("data-svelte")),
            ("Angular", html.contains("ng-version") || html.contains("app-root")),
            ("Astro", html.contains("astro-island") || html.contains("data-astro-")),
            ("Remix / React Router", html.contains("__remixContext") || html.contains("__reactRouter")),
        ];

        for (name, matched) in checks {
            if matched {
                detected.push(name);
            }
        }

        let script_sel = Selector::parse("script").expect("valid selector");
        let inline_scripts = ctx
            .document
            .select(&script_sel)
            .filter(|el| el.value().attr("src").is_none())
            .count();

        let root_ids = ["root", "app", "__next", "__nuxt", "gatsby-focus-wrapper"];
        let found_roots: Vec<&str> = root_ids
            .iter()
            .copied()
            .filter(|id| html.contains(&format!("id=\"{}\"", id)) || html.contains(&format!("id='{}'", id)))
            .collect();

        let mode = if html.contains("__NEXT_DATA__") || html.contains("__NUXT__") || html.contains("__remixContext") {
            "SSR / Hydrated"
        } else if !found_roots.is_empty() {
            "CSR / SPA Shell"
        } else {
            "Static / Server HTML"
        };

        let key_values = vec![
            KeyValueEntry {
                key: "Detected Frameworks".into(),
                value: if detected.is_empty() { "None detected (static or custom)".into() } else { detected.join(", ") },
                note: format!("{}", detected.len()),
            },
            KeyValueEntry {
                key: "Rendering Mode".into(),
                value: mode.into(),
                note: "Heuristic".into(),
            },
            KeyValueEntry {
                key: "Mount Roots".into(),
                value: if found_roots.is_empty() { "No standard SPA root id".into() } else { found_roots.join(", ") },
                note: "DOM".into(),
            },
            KeyValueEntry {
                key: "Inline <script> Blocks".into(),
                value: inline_scripts.to_string(),
                note: "Hydration/Boot".into(),
            },
        ];

        ModuleOutput {
            module_id: "react-toolkit".into(),
            count_label: format!("{}", detected.len()),
            key_values,
            ..Default::default()
        }
    }
}
