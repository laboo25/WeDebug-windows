use scraper::Selector;
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct OverviewModule;

impl DebugModule for OverviewModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "overview".into(),
            label: "Overview".into(),
            group: "Inspector".into(),
            description: "Document summary, HTTP response metadata, and redirect path.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let title_sel = Selector::parse("title").expect("valid selector");
        let desc_sel = Selector::parse("meta[name='description']").expect("valid selector");
        let lang_sel = Selector::parse("html").expect("valid selector");

        let title = ctx
            .document
            .select(&title_sel)
            .next()
            .map(|n| n.text().collect::<String>().trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "(No <title> element)".into());

        let description = ctx
            .document
            .select(&desc_sel)
            .next()
            .and_then(|n| n.value().attr("content"))
            .unwrap_or("(Not declared)")
            .to_string();

        let lang = ctx
            .document
            .select(&lang_sel)
            .next()
            .and_then(|n| n.value().attr("lang"))
            .unwrap_or("(Unspecified)")
            .to_string();

        let content_type = ctx
            .headers
            .iter()
            .find(|(k, _)| k.eq_ignore_ascii_case("content-type"))
            .map(|(_, v)| v.clone())
            .unwrap_or_else(|| "(Unknown)".into());

        let key_values = vec![
            KeyValueEntry {
                key: "Requested URL".into(),
                value: ctx.requested_url.to_string(),
                note: "Input".into(),
            },
            KeyValueEntry {
                key: "Final URL".into(),
                value: ctx.final_url.to_string(),
                note: format!("{} hops", ctx.redirect_chain.len()),
            },
            KeyValueEntry {
                key: "HTTP Status".into(),
                value: format!("{} {}", ctx.status_code, ctx.status_text),
                note: ctx.protocol.to_string(),
            },
            KeyValueEntry {
                key: "Document Title".into(),
                value: title,
                note: format!("{} chars", ctx.raw_html.len()),
            },
            KeyValueEntry {
                key: "Meta Description".into(),
                value: description,
                note: "SEO".into(),
            },
            KeyValueEntry {
                key: "Content-Type".into(),
                value: content_type,
                note: "MIME".into(),
            },
            KeyValueEntry {
                key: "Document Language".into(),
                value: lang,
                note: "html[lang]".into(),
            },
        ];

        ModuleOutput {
            module_id: "overview".into(),
            count_label: format!("{}", ctx.status_code),
            key_values,
            ..Default::default()
        }
    }
}
