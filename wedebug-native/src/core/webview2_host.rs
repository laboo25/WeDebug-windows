/// Embedded Windows Microsoft Edge WebView2 host (`0 MB` bundled browser engine).
///
/// Embeds a native child WebView2 directly inside the Slint preview viewport using
/// `wry::WebViewBuilder::build_as_child`, exposing a loopback-only CDP port (`127.0.0.1:0`)
/// so WeDebug's existing pure-Rust CDP client streams real `Elements`, `Console`,
/// `Network`, `Cookies`, `Storage`, JS evaluation, and element picking right into the
/// custom Slint UI.
///
/// On non-Windows targets this module compiles to a clean zero-cost stub so static checks
/// and cross-platform development continue to work seamlessly.

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct PreviewRect {
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
}

impl PreviewRect {
    pub fn is_valid(&self) -> bool {
        self.width >= 24.0 && self.height >= 24.0
    }
}

/// Computes the exact logical-pixel preview bounds matching `wedebug-native/ui/main.slint`:
/// - Header height: `titlebar (40) + toolbar (44) + hairline (1) = 85px`
/// - Preview toolbar height: `38px + hairline (1) = 39px`
/// - Status bar height: `24px`
/// - Sidebar width (when open): `220px + hairline (1) = 221px`
/// - Floating Bottom Dock clearance (when visible & not in Split View): `58px`
pub fn compute_preview_rect(
    window_width: f32,
    window_height: f32,
    show_sidebar: bool,
    is_split_active: bool,
    reserve_dock: bool,
) -> PreviewRect {
    let side_offset = if show_sidebar { 221.0 } else { 0.0 };
    let header_height = 85.0;
    let preview_bar_height = 39.0;
    let statusbar_height = 24.0;
    let dock_reserve = if reserve_dock && !is_split_active {
        58.0
    } else {
        0.0
    };

    let content_width = (window_width - side_offset).max(0.0);
    let content_height = (window_height - header_height - statusbar_height).max(0.0);

    let width = if is_split_active {
        ((content_width / 2.0) - 4.0).max(0.0)
    } else {
        content_width
    };
    let height = (content_height - preview_bar_height - dock_reserve).max(0.0);

    PreviewRect {
        x: side_offset,
        y: header_height + preview_bar_height,
        width,
        height,
    }
}

#[cfg(target_os = "windows")]
mod imp {
    use std::net::TcpListener;
    use std::path::PathBuf;
    use raw_window_handle::{HandleError, HasWindowHandle, RawWindowHandle, WindowHandle};
    use slint::ComponentHandle;
    use wry::dpi::{LogicalPosition, LogicalSize};
    use wry::{PageLoadEvent, Rect, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows};
    use crate::MainWindow;
    use super::PreviewRect;

    struct RawParentHandle(RawWindowHandle);

    impl HasWindowHandle for RawParentHandle {
        fn window_handle(&self) -> Result<WindowHandle<'_>, HandleError> {
            // Safety: Borrowed synchronously while the Slint MainWindow HWND is alive.
            Ok(unsafe { WindowHandle::borrow_raw(self.0) })
        }
    }

    fn pick_free_loopback_port() -> Result<u16, String> {
        let listener = TcpListener::bind("127.0.0.1:0")
            .map_err(|e| format!("Failed to allocate loopback CDP port: {}", e))?;
        let port = listener
            .local_addr()
            .map_err(|e| format!("Failed to inspect loopback CDP port: {}", e))?
            .port();
        drop(listener);
        Ok(port)
    }

    fn webview_data_dir() -> PathBuf {
        let base = std::env::var_os("LOCALAPPDATA")
            .or_else(|| std::env::var_os("TEMP"))
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("."));
        base.join("WeDebug").join("WebView2")
    }

    fn to_wry_rect(bounds: PreviewRect) -> Rect {
        Rect {
            position: LogicalPosition::new(bounds.x as f64, bounds.y as f64).into(),
            size: LogicalSize::new(bounds.width.max(1.0) as f64, bounds.height.max(1.0) as f64)
                .into(),
        }
    }

    pub struct EmbeddedWebView {
        webview: Option<WebView>,
        _web_context: Option<WebContext>,
        cdp_port: Option<u16>,
        current_url: String,
        last_bounds: Option<PreviewRect>,
        last_visible: bool,
        failed: bool,
    }

    impl EmbeddedWebView {
        pub fn new() -> Self {
            Self {
                webview: None,
                _web_context: None,
                cdp_port: None,
                current_url: String::new(),
                last_bounds: None,
                last_visible: false,
                failed: false,
            }
        }

        pub fn cdp_port(&self) -> Option<u16> {
            self.cdp_port
        }

        pub fn is_ready(&self) -> bool {
            self.webview.is_some()
        }

        pub fn has_failed(&self) -> bool {
            self.failed
        }

        pub fn current_url(&self) -> &str {
            &self.current_url
        }

        pub fn ensure_and_navigate<F>(
            &mut self,
            main_window: &MainWindow,
            url: &str,
            bounds: PreviewRect,
            visible: bool,
            on_page_loaded: F,
        ) -> Result<u16, String>
        where
            F: Fn(String) + 'static,
        {
            let trimmed = url.trim();
            if trimmed.is_empty() {
                return Err("Empty preview URL.".into());
            }

            if let Some(ref wv) = self.webview {
                let show = visible && bounds.is_valid();
                if self.last_bounds != Some(bounds) && bounds.is_valid() {
                    let _ = wv.set_bounds(to_wry_rect(bounds));
                    self.last_bounds = Some(bounds);
                }
                if self.current_url != trimmed {
                    wv.load_url(trimmed)
                        .map_err(|e| format!("WebView2 navigation failed: {}", e))?;
                    self.current_url = trimmed.to_string();
                }
                if self.last_visible != show {
                    let _ = wv.set_visible(show);
                    self.last_visible = show;
                }
                return Ok(self.cdp_port.unwrap_or(0));
            }

            if self.failed {
                return Err("WebView2 runtime unavailable in this session.".into());
            }

            let port = pick_free_loopback_port()?;
            let data_dir = webview_data_dir();
            let _ = std::fs::create_dir_all(&data_dir);

            let raw_handle = main_window
                .window()
                .window_handle()
                .window_handle()
                .map_err(|e| format!("Failed to acquire window handle: {}", e))?
                .as_raw();
            let parent = RawParentHandle(raw_handle);

            let mut web_context = WebContext::new(Some(data_dir));
            let args = format!("--remote-debugging-port={}", port);
            let show = visible && bounds.is_valid();
            let initial_bounds = if bounds.is_valid() {
                bounds
            } else {
                PreviewRect {
                    x: 0.0,
                    y: 124.0,
                    width: 640.0,
                    height: 400.0,
                }
            };

            let wv = WebViewBuilder::with_web_context(&mut web_context)
                .with_url(trimmed)
                .with_bounds(to_wry_rect(initial_bounds))
                .with_visible(show)
                .with_devtools(false)
                .with_additional_browser_args(&args)
                .with_on_page_load_handler(move |event, loaded_url| {
                    if matches!(event, PageLoadEvent::Finished) {
                        on_page_loaded(loaded_url);
                    }
                })
                .build_as_child(&parent)
                .map_err(|e| {
                    self.failed = true;
                    format!(
                        "Embedded WebView2 unavailable ({}). Falling back to background preview.",
                        e
                    )
                })?;

            self.cdp_port = Some(port);
            self.current_url = trimmed.to_string();
            self.last_bounds = Some(initial_bounds);
            self.last_visible = show;
            self.webview = Some(wv);
            self._web_context = Some(web_context);
            Ok(port)
        }

        pub fn reload(&self) {
            if let Some(ref wv) = self.webview {
                let _ = wv.reload();
            }
        }

        pub fn sync_layout(&mut self, bounds: PreviewRect, visible: bool) {
            let Some(ref wv) = self.webview else { return };
            let show = visible && bounds.is_valid();
            if show && self.last_bounds != Some(bounds) {
                let _ = wv.set_bounds(to_wry_rect(bounds));
                self.last_bounds = Some(bounds);
            }
            if self.last_visible != show {
                let _ = wv.set_visible(show);
                self.last_visible = show;
            }
        }
    }
}

#[cfg(not(target_os = "windows"))]
mod imp {
    use crate::MainWindow;
    use super::PreviewRect;

    pub struct EmbeddedWebView;

    impl EmbeddedWebView {
        pub fn new() -> Self {
            Self
        }

        pub fn cdp_port(&self) -> Option<u16> {
            None
        }

        pub fn is_ready(&self) -> bool {
            false
        }

        pub fn has_failed(&self) -> bool {
            true
        }

        pub fn current_url(&self) -> &str {
            ""
        }

        pub fn ensure_and_navigate<F>(
            &mut self,
            _main_window: &MainWindow,
            _url: &str,
            _bounds: PreviewRect,
            _visible: bool,
            _on_page_loaded: F,
        ) -> Result<u16, String>
        where
            F: Fn(String) + 'static,
        {
            Err("Embedded WebView2 preview is available on Windows.".into())
        }

        pub fn reload(&self) {}

        pub fn sync_layout(&mut self, _bounds: PreviewRect, _visible: bool) {}
    }
}

pub use imp::EmbeddedWebView;
