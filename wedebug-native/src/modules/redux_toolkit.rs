use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct ReduxToolkitModule;

impl DebugModule for ReduxToolkitModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "redux-toolkit".into(),
            label: "Redux Toolkit".into(),
            group: "Inspector".into(),
            description: "Preloaded state containers, Redux/Zustand/Pinia fingerprints, and slice sizes.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let html = ctx.raw_html;
        let markers = [
            ("__REDUX_STATE__", html.contains("__REDUX_STATE__")),
            ("__PRELOADED_STATE__", html.contains("__PRELOADED_STATE__")),
            ("__INITIAL_STATE__", html.contains("__INITIAL_STATE__")),
            ("__NEXT_DATA__", html.contains("__NEXT_DATA__")),
            ("__NUXT__", html.contains("__NUXT__")),
            ("__APOLLO_STATE__", html.contains("__APOLLO_STATE__")),
            ("Redux DevTools Hook", html.contains("__REDUX_DEVTOOLS_EXTENSION__")),
            ("Zustand / Pinia", html.to_ascii_lowercase().contains("zustand") || html.to_ascii_lowercase().contains("pinia")),
        ];

        let mut rows = Vec::new();
        let mut active_count = 0usize;

        for (label, present) in markers {
            if present {
                active_count += 1;
                rows.push(KeyValueEntry {
                    key: label.into(),
                    value: "Detected in document markup".into(),
                    note: "Active".into(),
                });
            }
        }

        if rows.is_empty() {
            rows.push(KeyValueEntry {
                key: "State Containers".into(),
                value: "No serialized Redux/hydration state embedded in initial HTML.".into(),
                note: "Empty".into(),
            });
        }

        ModuleOutput {
            module_id: "redux-toolkit".into(),
            count_label: format!("{}", active_count),
            key_values: rows,
            ..Default::default()
        }
    }
}
