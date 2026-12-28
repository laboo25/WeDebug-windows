use scraper::Selector;
use crate::core::module::{DebugModule, InspectionContext, KeyValueEntry, ModuleMeta, ModuleOutput};

pub struct LightroomToolsModule;

impl DebugModule for LightroomToolsModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "lightroom-tools".into(),
            label: "Lightroom Tools".into(),
            group: "Inspector".into(),
            description: "Media audit, image loading attributes, viewport readiness, and theme tokens.".into(),
        }
    }

    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput {
        let img_sel = Selector::parse("img").expect("valid selector");
        let viewport_sel = Selector::parse("meta[name='viewport']").expect("valid selector");
        let color_scheme_sel = Selector::parse("meta[name='color-scheme']").expect("valid selector");
        let theme_color_sel = Selector::parse("meta[name='theme-color']").expect("valid selector");

        let images: Vec<_> = ctx.document.select(&img_sel).collect();
        let lazy_images = images
            .iter()
            .filter(|el| el.value().attr("loading") == Some("lazy"))
            .count();
        let with_dims = images
            .iter()
            .filter(|el| el.value().attr("width").is_some() && el.value().attr("height").is_some())
            .count();

        let has_viewport = ctx.document.select(&viewport_sel).next().is_some();
        let color_scheme = ctx
            .document
            .select(&color_scheme_sel)
            .next()
            .and_then(|n| n.value().attr("content"))
            .unwrap_or("Not declared");
        let theme_color = ctx
            .document
            .select(&theme_color_sel)
            .next()
            .and_then(|n| n.value().attr("content"))
            .unwrap_or("Not declared");

        let key_values = vec![
            KeyValueEntry {
                key: "Total Images".into(),
                value: images.len().to_string(),
                note: "Media".into(),
            },
            KeyValueEntry {
                key: "Lazy-Loaded Images".into(),
                value: format!("{} / {}", lazy_images, images.len()),
                note: "loading=lazy".into(),
            },
            KeyValueEntry {
                key: "Explicit Dimensions".into(),
                value: format!("{} / {}", with_dims, images.len()),
                note: "CLS safety".into(),
            },
            KeyValueEntry {
                key: "Responsive Viewport".into(),
                value: if has_viewport { "Declared".into() } else { "Missing".into() },
                note: "Mobile".into(),
            },
            KeyValueEntry {
                key: "Color Scheme Meta".into(),
                value: color_scheme.into(),
                note: "Theme".into(),
            },
            KeyValueEntry {
                key: "Browser Theme Color".into(),
                value: theme_color.into(),
                note: "Accent".into(),
            },
        ];

        ModuleOutput {
            module_id: "lightroom-tools".into(),
            count_label: format!("{}", images.len()),
            key_values,
            ..Default::default()
        }
    }
}
