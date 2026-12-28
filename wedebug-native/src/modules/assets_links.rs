use scraper::Selector;
use crate::core::module::{AssetEntry, DebugModule, InspectionContext, ModuleMeta, ModuleOutput};

pub struct AssetsLinksModule;

impl DebugModule for AssetsLinksModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "assets".into(),
            label: "Assets & Links".into(),
            group: "Inspector".into(),
            description: "Scripts, stylesheets, images, and hyperlinks discovered in HTML.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let mut assets = Vec::new();

        let script_sel = Selector::parse("script[src]").expect("valid selector");
        for el in ctx.document.select(&script_sel) {
            if let Some(src) = el.value().attr("src") {
                let mode = if el.value().attr("defer").is_some() {
                    "defer"
                } else if el.value().attr("async").is_some() {
                    "async"
                } else {
                    "blocking"
                };
                assets.push(AssetEntry {
                    kind: "Script".into(),
                    url: resolve_url(ctx, src),
                    detail: mode.into(),
                });
            }
        }

        let css_sel = Selector::parse("link[rel~='stylesheet'][href]").expect("valid selector");
        for el in ctx.document.select(&css_sel) {
            if let Some(href) = el.value().attr("href") {
                assets.push(AssetEntry {
                    kind: "Stylesheet".into(),
                    url: resolve_url(ctx, href),
                    detail: "stylesheet".into(),
                });
            }
        }

        let img_sel = Selector::parse("img[src]").expect("valid selector");
        for el in ctx.document.select(&img_sel) {
            if let Some(src) = el.value().attr("src") {
                let alt_status = match el.value().attr("alt") {
                    Some(a) if !a.trim().is_empty() => "alt ok",
                    _ => "missing alt",
                };
                assets.push(AssetEntry {
                    kind: "Image".into(),
                    url: resolve_url(ctx, src),
                    detail: alt_status.into(),
                });
            }
        }

        let link_sel = Selector::parse("a[href]").expect("valid selector");
        for el in ctx.document.select(&link_sel).take(60) {
            if let Some(href) = el.value().attr("href") {
                let resolved = resolve_url(ctx, href);
                let scope = if resolved.starts_with(ctx.final_url.origin().ascii_serialization().as_str()) {
                    "internal"
                } else {
                    "external"
                };
                assets.push(AssetEntry {
                    kind: "Link".into(),
                    url: resolved,
                    detail: scope.into(),
                });
            }
        }

        ModuleOutput {
            module_id: "assets".into(),
            count_label: format!("{}", assets.len()),
            assets,
            ..Default::default()
        }
    }
}

fn resolve_url(ctx: &InspectionContext<'_>, raw: &str) -> String {
    ctx.final_url
        .join(raw)
        .map(|u| u.to_string())
        .unwrap_or_else(|_| raw.to_string())
}
