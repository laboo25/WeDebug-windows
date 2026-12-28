pub mod assets_links;
pub mod dom_inspector;
pub mod lightroom_tools;
pub mod network;
pub mod overview;
pub mod performance;
pub mod react_toolkit;
pub mod redux_toolkit;
pub mod security_headers;
pub mod server_debug;

use crate::registry::ModuleRegistry;

/// Registers every built-in WeDebug inspection module in display order.
pub fn register_default_modules(registry: &mut ModuleRegistry) {
    registry.register(overview::OverviewModule);
    registry.register(network::HeadersModule);
    registry.register(dom_inspector::DomInspectorModule);
    registry.register(assets_links::AssetsLinksModule);
    registry.register(react_toolkit::ReactToolkitModule);
    registry.register(redux_toolkit::ReduxToolkitModule);
    registry.register(lightroom_tools::LightroomToolsModule);
    registry.register(server_debug::ServerDebugModule);
    registry.register(security_headers::DiagnosticsModule);
    registry.register(performance::PerformanceModule);
}
