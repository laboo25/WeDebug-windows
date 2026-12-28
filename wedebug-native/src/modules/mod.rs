pub mod assets_links;
pub mod console;
pub mod cookies;
pub mod dom_inspector;
pub mod lightroom_tools;
pub mod network;
pub mod overview;
pub mod performance;
pub mod react_toolkit;
pub mod redux_toolkit;
pub mod remote_debug;
pub mod security_headers;
pub mod server_debug;
pub mod storage;

use crate::registry::ModuleRegistry;

/// Registers every built-in WeDebug inspection module in DevTools workflow order.
pub fn register_default_modules(registry: &mut ModuleRegistry) {
    registry.register(overview::OverviewModule);
    registry.register(dom_inspector::ElementsModule);
    registry.register(console::ConsoleModule);
    registry.register(network::NetworkModule);
    registry.register(cookies::CookiesModule);
    registry.register(storage::StorageModule);
    registry.register(diagnostics_module());
    registry.register(assets_links::AssetsLinksModule);
    registry.register(performance::PerformanceModule);
    registry.register(react_toolkit::ReactToolkitModule);
    registry.register(redux_toolkit::ReduxToolkitModule);
    registry.register(lightroom_tools::LightroomToolsModule);
    registry.register(server_debug::ServerDebugModule);
    registry.register(remote_debug::RemoteDebugModule);
}

fn diagnostics_module() -> security_headers::DiagnosticsModule {
    security_headers::DiagnosticsModule
}
