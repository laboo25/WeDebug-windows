use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct ServerDebugModule;

impl DebugModule for ServerDebugModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "server-debug".into(),
            label: "Server & Runtime".into(),
            group: "Inspector".into(),
            description: "Origin server headers, runtime hints, CORS, caching, and cookie flags.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let get_header = |name: &str| {
            ctx.headers
                .iter()
                .find(|(k, _)| k.eq_ignore_ascii_case(name))
                .map(|(_, v)| v.as_str())
                .unwrap_or("Not advertised")
        };

        let cookie_count = ctx
            .headers
            .iter()
            .filter(|(k, _)| k.eq_ignore_ascii_case("set-cookie"))
            .count();

        let key_values = vec![
            KeyValueEntry {
                key: "Server Header".into(),
                value: get_header("server").into(),
                note: "Origin".into(),
            },
            KeyValueEntry {
                key: "X-Powered-By".into(),
                value: get_header("x-powered-by").into(),
                note: "Runtime".into(),
            },
            KeyValueEntry {
                key: "CDN / Proxy Trace".into(),
                value: if get_header("cf-ray") != "Not advertised" {
                    format!("Cloudflare ({})", get_header("cf-ray"))
                } else if get_header("x-vercel-id") != "Not advertised" {
                    format!("Vercel ({})", get_header("x-vercel-id"))
                } else {
                    get_header("via").into()
                },
                note: "Edge".into(),
            },
            KeyValueEntry {
                key: "CORS Allow-Origin".into(),
                value: get_header("access-control-allow-origin").into(),
                note: "CORS".into(),
            },
            KeyValueEntry {
                key: "Cache-Control".into(),
                value: get_header("cache-control").into(),
                note: "Caching".into(),
            },
            KeyValueEntry {
                key: "Set-Cookie Headers".into(),
                value: format!("{} cookie(s) (values redacted)", cookie_count),
                note: "Cookies".into(),
            },
        ];

        ModuleOutput {
            module_id: "server-debug".into(),
            count_label: format!("{}", cookie_count),
            key_values,
            ..Default::default()
        }
    }
}
