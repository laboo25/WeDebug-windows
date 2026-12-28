use crate::core::module::{DebugModule, InspectionContext, ModuleMeta, ModuleOutput};

pub struct RemoteDebugModule;

impl DebugModule for RemoteDebugModule {
    fn meta(&self) -> ModuleMeta {
        ModuleMeta {
            id: "remote".into(),
            label: "Remote".into(),
            group: "Inspector".into(),
            description: "Remote debugging for Android WebView apps, mobile Chrome, iOS proxy, and desktop tabs via loopback CDP.".into(),
        }
    }

    fn run(&self, _ctx: &InspectionContext<'_>) -> ModuleOutput {
        ModuleOutput {
            module_id: "remote".into(),
            count_label: String::new(),
            ..Default::default()
        }
    }
}
