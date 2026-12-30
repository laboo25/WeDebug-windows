use scraper::Selector;
use crate::core::module::{DebugModule, DiagnosticEntry, InspectionContext, ModuleMeta, ModuleOutput};

pub struct ConsoleModule;

impl DebugModule for ConsoleModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "console".into(),
            label: "Console".into(),
            group: "Inspector".into(),
            description: "Static script/runtime checks plus live loopback CDP logs when attached.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let mut entries: Vec<DiagnosticEntry> = Vec::new();
        let script_sel = Selector::parse("script").expect("valid selector");
        let all_sel = Selector::parse("*").expect("valid selector");

        let is_https = ctx.final_url.scheme() == "https";
        let mut mixed_count = 0usize;
        let mut missing_sri = 0usize;
        let mut external_scripts = 0usize;
        let mut eval_hits = 0usize;
        let mut console_errors = 0usize;
        let mut console_calls = 0usize;
        let mut inline_handlers = 0usize;

        for script in ctx.document.select(&script_sel) {
            if let Some(src) = script.value().attr("src") {
                if is_https && src.trim_start().starts_with("http://") {
                    mixed_count += 1;
                }
                let is_external = src.starts_with("https://") || src.starts_with("http://") || src.starts_with("//");
                if is_external {
                    external_scripts += 1;
                    if !src.contains(ctx.final_url.host_str().unwrap_or(""))
                        && script.value().attr("integrity").is_none()
                    {
                        missing_sri += 1;
                    }
                }
            } else {
                let code = script.text().collect::<String>();
                if code.contains("eval(") || code.contains("new Function(") {
                    eval_hits += 1;
                }
                if code.contains("console.error(") || code.contains("throw new Error(") {
                    console_errors += 1;
                }
                if code.contains("console.log(")
                    || code.contains("console.warn(")
                    || code.contains("console.error(")
                {
                    console_calls += 1;
                }
            }
        }

        for el in ctx.document.select(&all_sel).take(400) {
            for attr in el.value().attrs() {
                if attr.0.len() > 2
                    && attr.0.starts_with("on")
                    && attr.0.chars().all(|c| c.is_ascii_alphabetic())
                {
                    inline_handlers += 1;
                }
            }
        }

        if mixed_count > 0 {
            entries.push(DiagnosticEntry {
                severity: "error".into(),
                code: "MIXED-SCRIPT".into(),
                message: format!("Mixed content: {} script(s) loaded over http:// on HTTPS.", mixed_count),
                detail: "".into(),
            });
        }
        if console_errors > 0 {
            entries.push(DiagnosticEntry {
                severity: "warn".into(),
                code: "ERROR-PATH".into(),
                message: format!("{} inline script(s) call console.error() or throw Error.", console_errors),
                detail: "".into(),
            });
        }
        if eval_hits > 0 {
            entries.push(DiagnosticEntry {
                severity: "warn".into(),
                code: "UNSAFE-EVAL".into(),
                message: format!("{} inline script(s) use eval() or new Function().", eval_hits),
                detail: "".into(),
            });
        }
        if missing_sri > 0 {
            entries.push(DiagnosticEntry {
                severity: "info".into(),
                code: "SRI-MISSING".into(),
                message: format!("{} external script(s) missing integrity attribute.", missing_sri),
                detail: "".into(),
            });
        }
        if inline_handlers > 0 {
            entries.push(DiagnosticEntry {
                severity: "info".into(),
                code: "INLINE-HANDLER".into(),
                message: format!("{} inline on*= event handler(s) found.", inline_handlers),
                detail: "".into(),
            });
        }
        if console_calls > 0 {
            entries.push(DiagnosticEntry {
                severity: "info".into(),
                code: "CONSOLE-CALL".into(),
                message: format!("{} inline script(s) contain console calls.", console_calls),
                detail: "".into(),
            });
        }
        if external_scripts > 0 {
            entries.push(DiagnosticEntry {
                severity: "info".into(),
                code: "EXT-SCRIPTS".into(),
                message: format!("{} external script(s) loaded.", external_scripts),
                detail: "".into(),
            });
        }
        if entries.is_empty() {
            entries.push(DiagnosticEntry {
                severity: "pass".into(),
                code: "".into(),
                message: "No console errors or warnings.".into(),
                detail: "".into(),
            });
        }

        let issue_total = entries
            .iter()
            .filter(|e| e.severity == "error" || e.severity == "warn")
            .count();

        ModuleOutput {
            module_id: "console".into(),
            count_label: format!("{}", if issue_total > 0 { issue_total } else { entries.len() }),
            diagnostics: entries,
            ..Default::default()
        }
    }
}
