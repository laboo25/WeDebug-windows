use scraper::Selector;
use crate::core::module::{DebugModule, DiagnosticEntry, InspectionContext, ModuleMeta, ModuleOutput};

pub struct DiagnosticsModule;

impl DebugModule for DiagnosticsModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "diagnostics".into(),
            label: "Diagnostics".into(),
            group: "Inspector".into(),
            description: "Security headers, accessibility, and SEO checks.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let mut diagnostics = Vec::new();
        let has_header = |name: &str| {
            ctx.headers
                .iter()
                .any(|(k, v)| k.eq_ignore_ascii_case(name) && !v.trim().is_empty())
        };

        if ctx.final_url.scheme() == "https" {
            diagnostics.push(DiagnosticEntry {
                severity: "pass".into(),
                code: "TRANSPORT_HTTPS".into(),
                message: "Page served over HTTPS".into(),
                detail: ctx.final_url.origin().ascii_serialization(),
            });
        } else {
            diagnostics.push(DiagnosticEntry {
                severity: "error".into(),
                code: "TRANSPORT_HTTP".into(),
                message: "Page is not served over HTTPS".into(),
                detail: "Unencrypted transport exposes traffic to interception.".into(),
            });
        }

        let header_checks = [
            ("content-security-policy", "warn", "SEC_CSP", "Missing Content-Security-Policy header"),
            ("strict-transport-security", "warn", "SEC_HSTS", "Missing Strict-Transport-Security header"),
            ("x-content-type-options", "info", "SEC_NOSNIFF", "Missing X-Content-Type-Options header"),
            ("x-frame-options", "info", "SEC_FRAME", "Missing X-Frame-Options header"),
            ("referrer-policy", "info", "SEC_REFERRER", "Missing Referrer-Policy header"),
        ];

        for (header, sev, code, missing_msg) in header_checks {
            if has_header(header) {
                diagnostics.push(DiagnosticEntry {
                    severity: "pass".into(),
                    code: code.into(),
                    message: format!("{} header present", header),
                    detail: "Origin declares this security header.".into(),
                });
            } else {
                diagnostics.push(DiagnosticEntry {
                    severity: sev.into(),
                    code: code.into(),
                    message: missing_msg.into(),
                    detail: format!("Consider sending `{}` from the web server.", header),
                });
            }
        }

        let img_sel = Selector::parse("img").expect("valid selector");
        let missing_alt = ctx
            .document
            .select(&img_sel)
            .filter(|el| el.value().attr("alt").map(|a| a.trim().is_empty()).unwrap_or(true))
            .count();
        if missing_alt > 0 {
            diagnostics.push(DiagnosticEntry {
                severity: "warn".into(),
                code: "A11Y_IMG_ALT".into(),
                message: format!("{} image(s) missing descriptive alt text", missing_alt),
                detail: "Add concise alt attributes for screen readers and broken-image fallback.".into(),
            });
        }

        let h1_sel = Selector::parse("h1").expect("valid selector");
        let h1_count = ctx.document.select(&h1_sel).count();
        if h1_count == 0 {
            diagnostics.push(DiagnosticEntry {
                severity: "warn".into(),
                code: "SEO_H1_MISSING".into(),
                message: "No H1 heading found in document".into(),
                detail: "Include a clear primary heading to establish document hierarchy.".into(),
            });
        }

        let issue_count = diagnostics
            .iter()
            .filter(|d| d.severity == "error" || d.severity == "warn")
            .count();

        ModuleOutput {
            module_id: "diagnostics".into(),
            count_label: format!("{}", issue_count),
            diagnostics,
            ..Default::default()
        }
    }
}
