#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app;
mod core;
mod modules;
mod registry;

use std::sync::{Arc, Mutex};
use slint::{ComponentHandle, Image, Model, ModelRc, Rgba8Pixel, SharedPixelBuffer, VecModel, Weak};

use app::inspector::run_inspection;
use app::state::{
    apply_cdp_snapshot, dedup_recent_entries, extract_host_label, normalize_url, sync_browser_ui,
    BrowserState, RecentEntry, TabSession,
};
use core::cdp;
use core::version;
use modules::register_default_modules;
use registry::ModuleRegistry;

slint::include_modules!();

fn ui_prefs_path() -> std::path::PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .or_else(|| std::env::var_os("HOME"))
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| std::path::PathBuf::from("."));
    base.join("WeDebug").join("ui-prefs.cfg")
}

fn recent_urls_path() -> std::path::PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .or_else(|| std::env::var_os("HOME"))
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| std::path::PathBuf::from("."));
    base.join("WeDebug").join("recent-urls.cfg")
}

fn load_recent_urls() -> Vec<RecentEntry> {
    let Ok(raw) = std::fs::read_to_string(recent_urls_path()) else {
        return Vec::new();
    };
    let mut parsed = Vec::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        if let Some((url, ts)) = trimmed.split_once('\t') {
            let updated_at = ts.trim().parse::<u64>().unwrap_or(0);
            parsed.push(RecentEntry {
                url: url.trim().to_string(),
                updated_at,
            });
        } else {
            parsed.push(RecentEntry {
                url: trimmed.to_string(),
                updated_at: 0,
            });
        }
    }
    dedup_recent_entries(parsed)
}

fn save_recent_urls(entries: &[RecentEntry]) {
    let path = recent_urls_path();
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let body = entries
        .iter()
        .map(|entry| format!("{}\t{}", entry.url, entry.updated_at))
        .collect::<Vec<_>>()
        .join("\n");
    let _ = std::fs::write(path, body);
}

#[derive(Clone, Debug)]
struct UiPrefs {
    dark_mode: bool,
    sidebar_open: bool,
    nav_mode: String,
    dock_minimized: bool,
    dock_offset_x: f32,
    dock_offset_y: f32,
}

impl Default for UiPrefs {
    fn default() -> Self {
        Self {
            dark_mode: true,
            sidebar_open: true,
            nav_mode: "dock".to_string(),
            dock_minimized: false,
            dock_offset_x: 0.0,
            dock_offset_y: 0.0,
        }
    }
}

fn clamp_dock_offset(value: f32) -> f32 {
    if value.is_finite() {
        value.clamp(-1600.0, 1600.0)
    } else {
        0.0
    }
}

fn normalize_nav_mode(raw: &str) -> String {
    if raw.trim() == "sidebar" {
        "sidebar".to_string()
    } else {
        "dock".to_string()
    }
}

fn load_ui_prefs() -> UiPrefs {
    let mut prefs = UiPrefs::default();
    let Ok(raw) = std::fs::read_to_string(ui_prefs_path()) else {
        return prefs;
    };
    let mut prefs_version = 1u32;
    for line in raw.lines() {
        if let Some((k, v)) = line.split_once('=') {
            let val = v.trim();
            match k.trim() {
                "prefs_version" => {
                    if let Ok(ver) = val.parse::<u32>() {
                        prefs_version = ver;
                    }
                }
                "dark_mode" => prefs.dark_mode = val != "false" && val != "0",
                "sidebar_open" => prefs.sidebar_open = val != "false" && val != "0",
                "nav_mode" => prefs.nav_mode = normalize_nav_mode(val),
                "dock_minimized" => prefs.dock_minimized = val == "true" || val == "1",
                "dock_offset_x" => {
                    if let Ok(x) = val.parse::<f32>() {
                        prefs.dock_offset_x = clamp_dock_offset(x);
                    }
                }
                "dock_offset_y" => {
                    if let Ok(y) = val.parse::<f32>() {
                        prefs.dock_offset_y = clamp_dock_offset(y);
                    }
                }
                _ => {}
            }
        }
    }
    if prefs_version < 2 {
        prefs.dock_offset_x = 0.0;
        prefs.dock_offset_y = 0.0;
    }
    prefs
}

fn save_ui_prefs(prefs: &UiPrefs) {
    let path = ui_prefs_path();
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let body = format!(
        "prefs_version=2\ndark_mode={}\nsidebar_open={}\nnav_mode={}\ndock_minimized={}\ndock_offset_x={:.1}\ndock_offset_y={:.1}\n",
        prefs.dark_mode,
        prefs.sidebar_open,
        normalize_nav_mode(&prefs.nav_mode),
        prefs.dock_minimized,
        clamp_dock_offset(prefs.dock_offset_x),
        clamp_dock_offset(prefs.dock_offset_y),
    );
    let _ = std::fs::write(path, body);
}

fn save_current_ui_prefs(ui: &MainWindow) {
    let prefs = UiPrefs {
        dark_mode: ui.global::<Theme>().get_dark_mode(),
        sidebar_open: ui.get_sidebar_open(),
        nav_mode: normalize_nav_mode(ui.get_nav_mode().as_str()),
        dock_minimized: ui.get_dock_minimized(),
        dock_offset_x: clamp_dock_offset(ui.get_dock_offset_x()),
        dock_offset_y: clamp_dock_offset(ui.get_dock_offset_y()),
    };
    save_ui_prefs(&prefs);
}

#[cfg(windows)]
mod native_frame {
    use std::cell::RefCell;
    use std::sync::atomic::{AtomicBool, AtomicIsize, AtomicU32, Ordering};
    use raw_window_handle::{HasWindowHandle, RawWindowHandle};
    use slint::{ComponentHandle, Weak, Window};
    use crate::MainWindow;

    const WM_NCLBUTTONDOWN: u32 = 0x00A1;
    const WM_NCHITTEST: u32 = 0x0084;
    const WM_GETMINMAXINFO: u32 = 0x0024;
    const WM_SIZE: u32 = 0x0005;
    const WM_NCDESTROY: u32 = 0x0082;
    const WM_EXITSIZEMOVE: u32 = 0x0232;
    const WM_CLOSE: u32 = 0x0010;
    const SW_MAXIMIZE: i32 = 3;
    const SW_MINIMIZE: i32 = 6;
    const SW_RESTORE: i32 = 9;
    const VK_LBUTTON: i32 = 0x01;
    const VK_RBUTTON: i32 = 0x02;
    const SM_SWAPBUTTON: i32 = 23;
    const GWLP_WNDPROC: i32 = -4;
    const SIZE_MAXIMIZED: usize = 2;
    const SIZE_RESTORED: usize = 0;
    const MONITOR_DEFAULTTONEAREST: u32 = 2;
    const CF_UNICODETEXT: u32 = 13;
    const GMEM_MOVEABLE: u32 = 0x0002;
    const MIN_LOGICAL_WIDTH: f32 = 720.0;
    const MIN_LOGICAL_HEIGHT: f32 = 520.0;
    const RESIZE_BORDER_LOGICAL: f32 = 6.0;

    pub const HTCAPTION: usize = 2;
    pub const HTLEFT: usize = 10;
    pub const HTRIGHT: usize = 11;
    pub const HTTOP: usize = 12;
    pub const HTTOPLEFT: usize = 13;
    pub const HTTOPRIGHT: usize = 14;
    pub const HTBOTTOM: usize = 15;
    pub const HTBOTTOMLEFT: usize = 16;
    pub const HTBOTTOMRIGHT: usize = 17;

    static ORIG_WNDPROC: AtomicIsize = AtomicIsize::new(0);
    static SCALE_MILLI: AtomicU32 = AtomicU32::new(1000);
    static IN_NC_ACTION: AtomicBool = AtomicBool::new(false);
    thread_local! {
        static SUBCLASS_UI: RefCell<Option<Weak<MainWindow>>> = const { RefCell::new(None) };
    }

    struct NcActionGuard;
    impl Drop for NcActionGuard {
        fn drop(&mut self) {
            IN_NC_ACTION.store(false, Ordering::SeqCst);
        }
    }

    #[repr(C)]
    struct Point {
        x: i32,
        y: i32,
    }

    #[repr(C)]
    struct Rect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[repr(C)]
    struct MinMaxInfo {
        pt_reserved: Point,
        pt_max_size: Point,
        pt_max_position: Point,
        pt_min_track_size: Point,
        pt_max_track_size: Point,
    }

    #[repr(C)]
    struct MonitorInfo {
        cb_size: u32,
        rc_monitor: Rect,
        rc_work: Rect,
        dw_flags: u32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn ReleaseCapture() -> i32;
        fn SendMessageW(hwnd: isize, msg: u32, wparam: usize, lparam: isize) -> isize;
        fn PostMessageW(hwnd: isize, msg: u32, wparam: usize, lparam: isize) -> i32;
        fn ShowWindow(hwnd: isize, cmd_show: i32) -> i32;
        fn IsZoomed(hwnd: isize) -> i32;
        fn GetCursorPos(point: *mut Point) -> i32;
        fn GetAsyncKeyState(vkey: i32) -> i16;
        fn GetSystemMetrics(index: i32) -> i32;
        fn GetWindowRect(hwnd: isize, rect: *mut Rect) -> i32;
        fn MonitorFromWindow(hwnd: isize, flags: u32) -> isize;
        fn GetMonitorInfoW(hmonitor: isize, info: *mut MonitorInfo) -> i32;
        fn SetWindowLongPtrW(hwnd: isize, index: i32, new_long: isize) -> isize;
        fn CallWindowProcW(
            prev: isize,
            hwnd: isize,
            msg: u32,
            wparam: usize,
            lparam: isize,
        ) -> isize;
        fn OpenClipboard(hwnd: isize) -> i32;
        fn EmptyClipboard() -> i32;
        fn SetClipboardData(format: u32, hmem: isize) -> isize;
        fn CloseClipboard() -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GlobalAlloc(flags: u32, bytes: usize) -> isize;
        fn GlobalLock(hmem: isize) -> *mut u8;
        fn GlobalUnlock(hmem: isize) -> i32;
        fn GlobalFree(hmem: isize) -> isize;
    }

    fn current_scale() -> f32 {
        let milli = SCALE_MILLI.load(Ordering::Relaxed);
        (milli as f32 / 1000.0).max(1.0)
    }

    fn sync_maximized_to_ui(maximized: bool) {
        SUBCLASS_UI.with(|cell| {
            let Ok(guard) = cell.try_borrow() else { return };
            if let Some(ui) = guard.as_ref().and_then(|w| w.upgrade()) {
                if ui.get_is_maximized() != maximized {
                    ui.set_is_maximized(maximized);
                }
            }
        });
    }

    fn dispatch_pointer_reset(window: &Window) {
        #[allow(deprecated)]
        let _ = window.try_dispatch_event(slint::platform::WindowEvent::PointerReleased {
            position: slint::LogicalPosition::new(-1.0, -1.0),
            button: slint::platform::PointerEventButton::Left,
        });
        #[allow(deprecated)]
        let _ = window.try_dispatch_event(slint::platform::WindowEvent::PointerExited);
    }

    fn reset_pointer_after_size_move() {
        let weak = SUBCLASS_UI.with(|cell| {
            cell.try_borrow().ok().and_then(|guard| guard.clone())
        });
        if let Some(ui_weak) = weak {
            // Defer outside WndProc so Slint never processes a re-entrant pointer event.
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = ui_weak.upgrade() {
                    dispatch_pointer_reset(ui.window());
                }
            });
        }
    }

    fn is_primary_button_down() -> bool {
        // SAFETY: Win32 input state query with no pointer aliasing.
        unsafe {
            let vkey = if GetSystemMetrics(SM_SWAPBUTTON) != 0 {
                VK_RBUTTON
            } else {
                VK_LBUTTON
            };
            ((GetAsyncKeyState(vkey) as u16) & 0x8000) != 0
        }
    }

    unsafe extern "system" fn subclass_wndproc(
        hwnd: isize,
        msg: u32,
        wparam: usize,
        lparam: isize,
    ) -> isize {
        let orig = ORIG_WNDPROC.load(Ordering::SeqCst);

        match msg {
            WM_GETMINMAXINFO if lparam != 0 => {
                let info = &mut *(lparam as *mut MinMaxInfo);
                let scale = current_scale();
                info.pt_min_track_size.x = (MIN_LOGICAL_WIDTH * scale).round() as i32;
                info.pt_min_track_size.y = (MIN_LOGICAL_HEIGHT * scale).round() as i32;

                let hmon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
                if hmon != 0 {
                    let mut mi = MonitorInfo {
                        cb_size: std::mem::size_of::<MonitorInfo>() as u32,
                        rc_monitor: Rect { left: 0, top: 0, right: 0, bottom: 0 },
                        rc_work: Rect { left: 0, top: 0, right: 0, bottom: 0 },
                        dw_flags: 0,
                    };
                    if GetMonitorInfoW(hmon, &mut mi) != 0 {
                        info.pt_max_position.x = mi.rc_work.left - mi.rc_monitor.left;
                        info.pt_max_position.y = mi.rc_work.top - mi.rc_monitor.top;
                        info.pt_max_size.x = mi.rc_work.right - mi.rc_work.left;
                        info.pt_max_size.y = mi.rc_work.bottom - mi.rc_work.top;
                    }
                }
                return 0;
            }
            WM_NCHITTEST if IsZoomed(hwnd) == 0 => {
                let mut rect = Rect { left: 0, top: 0, right: 0, bottom: 0 };
                if GetWindowRect(hwnd, &mut rect) != 0 {
                    let x = (lparam as u16) as i16 as i32;
                    let y = ((lparam >> 16) as u16) as i16 as i32;
                    let border = (RESIZE_BORDER_LOGICAL * current_scale()).round().max(5.0) as i32;

                    let on_left = x >= rect.left && x < rect.left + border;
                    let on_right = x <= rect.right && x >= rect.right - border;
                    let on_top = y >= rect.top && y < rect.top + border;
                    let on_bottom = y <= rect.bottom && y >= rect.bottom - border;

                    if on_top && on_left {
                        return HTTOPLEFT as isize;
                    }
                    if on_top && on_right {
                        return HTTOPRIGHT as isize;
                    }
                    if on_bottom && on_left {
                        return HTBOTTOMLEFT as isize;
                    }
                    if on_bottom && on_right {
                        return HTBOTTOMRIGHT as isize;
                    }
                    if on_left {
                        return HTLEFT as isize;
                    }
                    if on_right {
                        return HTRIGHT as isize;
                    }
                    if on_top {
                        return HTTOP as isize;
                    }
                    if on_bottom {
                        return HTBOTTOM as isize;
                    }
                }
            }
            WM_SIZE => {
                if wparam == SIZE_MAXIMIZED {
                    sync_maximized_to_ui(true);
                } else if wparam == SIZE_RESTORED {
                    sync_maximized_to_ui(false);
                }
                let ui_weak = SUBCLASS_UI.with(|cell| {
                    cell.try_borrow().ok().and_then(|g| g.clone())
                });
                if let Some(weak) = ui_weak {
                    let _ = slint::invoke_from_event_loop(move || {
                        if let Some(ui) = weak.upgrade() {
                            crate::webview_sync::sync_layout_only(&ui);
                        }
                    });
                }
            }
            WM_EXITSIZEMOVE => {
                reset_pointer_after_size_move();
            }
            WM_NCDESTROY => {
                SUBCLASS_UI.with(|cell| {
                    if let Ok(mut guard) = cell.try_borrow_mut() {
                        *guard = None;
                    }
                });
                if orig != 0 {
                    SetWindowLongPtrW(hwnd, GWLP_WNDPROC, orig);
                    ORIG_WNDPROC.store(0, Ordering::SeqCst);
                    return CallWindowProcW(orig, hwnd, msg, wparam, lparam);
                }
            }
            _ => {}
        }

        if orig != 0 {
            CallWindowProcW(orig, hwnd, msg, wparam, lparam)
        } else {
            0
        }
    }

    fn win32_hwnd(window: &Window) -> Option<isize> {
        let slint_handle = window.window_handle();
        let raw = slint_handle.window_handle().ok()?;
        match raw.as_raw() {
            RawWindowHandle::Win32(win32) => Some(win32.hwnd.get()),
            _ => None,
        }
    }

    pub fn install_resize_subclass(main_window: &MainWindow) {
        let window = main_window.window();
        let scale = window.scale_factor().max(1.0);
        SCALE_MILLI.store((scale * 1000.0).round() as u32, Ordering::Relaxed);
        SUBCLASS_UI.with(|cell| {
            if let Ok(mut guard) = cell.try_borrow_mut() {
                *guard = Some(main_window.as_weak());
            }
        });
        if ORIG_WNDPROC.load(Ordering::SeqCst) != 0 {
            return;
        }
        let Some(hwnd) = win32_hwnd(window) else { return };
        // SAFETY: Installing a transparent WndProc subclass on the live window handle owned by this thread.
        unsafe {
            let prev = SetWindowLongPtrW(hwnd, GWLP_WNDPROC, subclass_wndproc as usize as isize);
            if prev != 0 {
                ORIG_WNDPROC.store(prev, Ordering::SeqCst);
            }
        }
    }

    pub fn schedule_nc_action(ui_weak: &Weak<MainWindow>, hit_test: usize) {
        let weak = ui_weak.clone();
        // Run outside Slint's pointer-event callback so mouse_grabber can be cleanly released
        // before Win32 steals capture inside WM_NCLBUTTONDOWN.
        let _ = slint::invoke_from_event_loop(move || {
            if IN_NC_ACTION.swap(true, Ordering::SeqCst) {
                return;
            }
            let _guard = NcActionGuard;
            let Some(ui) = weak.upgrade() else { return };
            let window = ui.window();
            let max = is_maximized(window);
            ui.set_is_maximized(max);
            if max {
                return;
            }
            let scale = window.scale_factor().max(1.0);
            SCALE_MILLI.store((scale * 1000.0).round() as u32, Ordering::Relaxed);

            // Always clear Slint's active TouchArea grab FIRST before Win32 enters modal drag/resize.
            dispatch_pointer_reset(window);

            if !is_primary_button_down() {
                return;
            }
            let Some(hwnd) = win32_hwnd(window) else { return };
            // SAFETY: hwnd is a valid live Win32 window handle obtained from Slint.
            unsafe {
                let mut pt = Point { x: 0, y: 0 };
                let lparam = if GetCursorPos(&mut pt) != 0 {
                    ((pt.y as i16 as u16 as isize) << 16) | (pt.x as i16 as u16 as isize)
                } else {
                    0
                };
                ReleaseCapture();
                SendMessageW(hwnd, WM_NCLBUTTONDOWN, hit_test, lparam);
            }
            dispatch_pointer_reset(window);
        });
    }

    pub fn minimize(window: &Window) {
        if let Some(hwnd) = win32_hwnd(window) {
            unsafe {
                ShowWindow(hwnd, SW_MINIMIZE);
            }
        } else {
            window.set_minimized(true);
        }
    }

    pub fn is_maximized(window: &Window) -> bool {
        if let Some(hwnd) = win32_hwnd(window) {
            unsafe { IsZoomed(hwnd) != 0 }
        } else {
            window.is_maximized()
        }
    }

    pub fn toggle_maximize(window: &Window) -> bool {
        if let Some(hwnd) = win32_hwnd(window) {
            unsafe {
                if IsZoomed(hwnd) != 0 {
                    ShowWindow(hwnd, SW_RESTORE);
                    false
                } else {
                    ShowWindow(hwnd, SW_MAXIMIZE);
                    true
                }
            }
        } else {
            let next = !window.is_maximized();
            window.set_maximized(next);
            next
        }
    }

    pub fn close(window: &Window) {
        if let Some(hwnd) = win32_hwnd(window) {
            unsafe {
                PostMessageW(hwnd, WM_CLOSE, 0, 0);
            }
        }
    }

    pub fn copy_to_clipboard(text: &str) -> bool {
        if text.is_empty() {
            return false;
        }
        let utf16: Vec<u16> = text.encode_utf16().chain(std::iter::once(0)).collect();
        let byte_len = utf16.len() * std::mem::size_of::<u16>();
        // SAFETY: Allocates movable UTF-16 buffer and hands ownership to Windows clipboard on success.
        unsafe {
            let hmem = GlobalAlloc(GMEM_MOVEABLE, byte_len);
            if hmem == 0 {
                return false;
            }
            let ptr = GlobalLock(hmem) as *mut u16;
            if ptr.is_null() {
                GlobalFree(hmem);
                return false;
            }
            std::ptr::copy_nonoverlapping(utf16.as_ptr(), ptr, utf16.len());
            GlobalUnlock(hmem);

            if OpenClipboard(0) == 0 {
                GlobalFree(hmem);
                return false;
            }
            EmptyClipboard();
            let result = SetClipboardData(CF_UNICODETEXT, hmem);
            CloseClipboard();
            if result == 0 {
                GlobalFree(hmem);
                return false;
            }
            true
        }
    }
}

#[cfg(not(windows))]
mod native_frame {
    use slint::Window;
    use crate::MainWindow;

    pub const HTCAPTION: usize = 2;
    pub const HTLEFT: usize = 10;
    pub const HTRIGHT: usize = 11;
    pub const HTTOP: usize = 12;
    pub const HTTOPLEFT: usize = 13;
    pub const HTTOPRIGHT: usize = 14;
    pub const HTBOTTOM: usize = 15;
    pub const HTBOTTOMLEFT: usize = 16;
    pub const HTBOTTOMRIGHT: usize = 17;

    pub fn install_resize_subclass(_main_window: &MainWindow) {}

    pub fn schedule_nc_action(_ui_weak: &slint::Weak<MainWindow>, _hit_test: usize) {}

    pub fn minimize(window: &Window) {
        window.set_minimized(true);
    }

    pub fn is_maximized(window: &Window) -> bool {
        window.is_maximized()
    }

    pub fn toggle_maximize(window: &Window) -> bool {
        let next = !window.is_maximized();
        window.set_maximized(next);
        next
    }

    pub fn close(_window: &Window) {}

    pub fn copy_to_clipboard(_text: &str) -> bool {
        false
    }
}

mod webview_sync {
    use std::cell::RefCell;
    use std::sync::{Arc, Mutex};
    use slint::{ComponentHandle, Weak};
    use crate::app::state::{apply_cdp_snapshot, extract_host_label, BrowserState};
    use crate::core::cdp;
    use crate::core::webview2_host::{compute_preview_rect, EmbeddedWebView, PreviewRect};
    use crate::{MainWindow, Theme};

    thread_local! {
        static HOST: RefCell<EmbeddedWebView> = RefCell::new(EmbeddedWebView::new());
    }

    pub fn effective_cdp_port(ui: &MainWindow, state: &Arc<Mutex<BrowserState>>) -> u16 {
        if let Ok(guard) = state.lock() {
            if let Some(port) = guard.embedded_cdp_port {
                return port;
            }
        }
        cdp::parse_port(&ui.get_cdp_port().to_string()).unwrap_or(cdp::DEFAULT_CDP_PORT)
    }

    fn compute_layout(ui: &MainWindow) -> (PreviewRect, bool) {
        let win_size = ui.window().size();
        let scale = ui.window().scale_factor().max(0.5);
        let logical_w = (win_size.width as f32) / scale;
        let logical_h = (win_size.height as f32) / scale;
        let bp_compact = ui.global::<Theme>().get_bp_compact();

        let has_report = ui.get_has_report();
        let is_loading = ui.get_is_loading();
        let active_module = ui.get_active_module().to_string();
        let is_home_view = !has_report && !is_loading && active_module != "remote";
        let is_compact = logical_w < bp_compact;
        let nav_mode = ui.get_nav_mode().to_string();
        let show_sidebar = !is_home_view
            && nav_mode == "sidebar"
            && ui.get_sidebar_open()
            && !is_compact;
        let inspect_layout = ui.get_inspect_layout().to_string();
        let is_split_active = has_report && !is_loading && inspect_layout == "split" && !is_compact;
        let is_popup_modal =
            has_report && !is_loading && ui.get_inspector_open() && inspect_layout == "floating";
        let preview_mode = ui.get_preview_mode().to_string();
        let reserve_dock = nav_mode == "dock" && !is_split_active && !is_home_view;

        let visible = has_report
            && !is_loading
            && !is_home_view
            && preview_mode == "web"
            && !is_popup_modal
            && !ui.get_settings_open()
            && !ui.get_reload_menu_open();

        let rect = compute_preview_rect(
            logical_w,
            logical_h,
            show_sidebar,
            is_split_active,
            reserve_dock,
        );
        (rect, visible)
    }

    pub fn sync_layout_only(ui: &MainWindow) {
        let (rect, visible) = compute_layout(ui);
        let is_showing = HOST.with(|cell| {
            let mut host = cell.borrow_mut();
            if !host.is_ready() {
                return false;
            }
            host.sync_layout(rect, visible);
            visible && rect.is_valid()
        });
        ui.set_webview_active(is_showing);
    }

    pub fn sync(ui: &MainWindow, state: &Arc<Mutex<BrowserState>>) {
        let (rect, visible) = compute_layout(ui);
        let active_url = if !ui.get_final_url().is_empty() {
            ui.get_final_url().to_string()
        } else {
            String::new()
        };

        let is_showing = HOST.with(|cell| {
            let mut host = cell.borrow_mut();
            if !host.is_ready() {
                return false;
            }
            if visible && !active_url.is_empty() && host.current_url() != active_url {
                let ui_weak = ui.as_weak();
                let st_done = Arc::clone(state);
                let _ = host.ensure_and_navigate(ui, &active_url, rect, true, move |loaded| {
                    attach_embedded_cdp(ui_weak.clone(), Arc::clone(&st_done), loaded);
                });
            } else {
                host.sync_layout(rect, visible);
            }
            visible && rect.is_valid()
        });
        ui.set_webview_active(is_showing);
    }

    pub fn hide_while_loading(ui: &MainWindow) {
        HOST.with(|cell| {
            let mut host = cell.borrow_mut();
            if host.is_ready() {
                let (rect, _) = compute_layout(ui);
                host.sync_layout(rect, false);
            }
        });
        ui.set_webview_active(false);
    }

    pub fn navigate_or_fallback(
        ui_weak: &Weak<MainWindow>,
        state: &Arc<Mutex<BrowserState>>,
        url: String,
        hard_reload: bool,
    ) -> bool {
        let Some(ui) = ui_weak.upgrade() else {
            return false;
        };
        let (rect, visible) = compute_layout(&ui);
        let ui_cb = ui_weak.clone();
        let st_cb = Arc::clone(state);
        let url_clone = url.clone();

        let result = HOST.with(|cell| {
            let mut host = cell.borrow_mut();
            if host.has_failed() {
                return Err("WebView2 unavailable".to_string());
            }
            let same_url = host.is_ready() && host.current_url() == url_clone.as_str();
            let res = host.ensure_and_navigate(&ui, &url_clone, rect, visible, move |loaded| {
                attach_embedded_cdp(ui_cb.clone(), Arc::clone(&st_cb), loaded);
            });
            if res.is_ok() && same_url && hard_reload {
                host.reload();
            }
            res
        });

        match result {
            Ok(port) => {
                if let Ok(mut guard) = state.lock() {
                    guard.embedded_cdp_port = Some(port);
                }
                ui.set_webview_active(visible && rect.is_valid());
                ui.set_preview_note(format!("WebView2 Live · {}", extract_host_label(&url)).into());
                attach_embedded_cdp(ui_weak.clone(), Arc::clone(state), url);
                true
            }
            Err(_) => {
                ui.set_webview_active(false);
                false
            }
        }
    }

    pub fn attach_embedded_cdp(
        ui_weak: Weak<MainWindow>,
        state: Arc<Mutex<BrowserState>>,
        loaded_url: String,
    ) {
        let port = match state.lock().ok().and_then(|g| g.embedded_cdp_port) {
            Some(p) if p > 0 => p,
            _ => return,
        };
        tokio::spawn(async move {
            tokio::time::sleep(std::time::Duration::from_millis(400)).await;
            let outcome = cdp::attach_and_capture(port).await;
            let _ = slint::invoke_from_event_loop(move || {
                let Some(ui) = ui_weak.upgrade() else { return };
                if let Ok(snapshot) = outcome {
                    if let Ok(mut guard) = state.lock() {
                        guard.active_cdp_ws_url = Some(snapshot.active_ws_url.clone());
                        guard.embedded_cdp_port = Some(port);
                    }
                    apply_cdp_snapshot(&ui, &snapshot);
                    let host = extract_host_label(if !snapshot.target_url.is_empty() {
                        &snapshot.target_url
                    } else {
                        &loaded_url
                    });
                    ui.set_cdp_status(format!("WebView2 Live · {}", host).into());
                    ui.set_preview_note(format!("WebView2 Live · {}", host).into());
                }
            });
        });
    }
}

fn trigger_inspection(
    ui_weak: Weak<MainWindow>,
    registry: Arc<ModuleRegistry>,
    state: Arc<Mutex<BrowserState>>,
    tab_id: i32,
    raw_url: String,
    push_history: bool,
    hard_reload: bool,
) {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        if let Ok(mut guard) = state.lock() {
            if let Some(tab) = guard.tab_mut(tab_id) {
                tab.error_message = "Enter a public http:// or https:// URL to inspect.".to_string();
            }
            if let Some(ui) = ui_weak.upgrade() {
                sync_browser_ui(&ui, &registry, &guard);
            }
        }
        return;
    }

    let normalized = normalize_url(trimmed);
    {
        let Ok(mut guard) = state.lock() else { return };
        if let Some(tab) = guard.tab_mut(tab_id) {
            if push_history {
                let keep_len = (tab.history_index + 1).max(0) as usize;
                tab.history.truncate(keep_len);
                tab.history.push(normalized.clone());
                tab.history_index = (tab.history.len() - 1) as isize;
            }
            tab.url_input = normalized.clone();
            tab.title = extract_host_label(&normalized);
            tab.is_loading = true;
            tab.error_message.clear();
        }
        if let Some(ui) = ui_weak.upgrade() {
            ui.set_has_preview_image(false);
            ui.set_preview_note("".into());
            webview_sync::hide_while_loading(&ui);
            sync_browser_ui(&ui, &registry, &guard);
        }
    }

    tokio::spawn(async move {
        let outcome = run_inspection(&registry, &normalized, hard_reload).await;
        let _ = slint::invoke_from_event_loop(move || {
            let Ok(mut guard) = state.lock() else { return };
            let mut recent_to_record: Option<String> = None;
            if let Some(tab) = guard.tab_mut(tab_id) {
                tab.is_loading = false;
                match outcome {
                    Ok(report) => {
                        let final_url = report.final_url.clone();
                        recent_to_record = Some(final_url.clone());
                        tab.url_input = final_url.clone();
                        tab.title = if !report.page_title.trim().is_empty() {
                            report.page_title.trim().to_string()
                        } else {
                            extract_host_label(&final_url)
                        };
                        tab.error_message.clear();
                        tab.report = Some(report);
                    }
                    Err(err) => {
                        tab.error_message = err;
                    }
                }
            }
            let cdp_ws = guard.active_cdp_ws_url.clone();
            let preview_url = recent_to_record.clone();
            if let Some(url) = recent_to_record {
                guard.record_recent(url);
                save_recent_urls(&guard.recent_urls);
            }
            let cdp_attached = cdp_ws.is_some();
            if let Some(ui) = ui_weak.upgrade() {
                sync_browser_ui(&ui, &registry, &guard);
                // Always open directly in browser-like Web Preview when a URL finishes loading
                ui.set_preview_mode("web".into());
                if hard_reload {
                    ui.set_status_summary("Hard reloaded (cache bypassed)".into());
                }
            }
            drop(guard);
            if let Some(url) = preview_url {
                if !webview_sync::navigate_or_fallback(&ui_weak, &state, url.clone(), hard_reload) {
                    trigger_preview_capture(&ui_weak, &state, Some(url), true);
                }
            } else if cdp_attached {
                trigger_preview_capture(&ui_weak, &state, None, true);
            }
        });
    });
}

fn trigger_preview_capture(
    ui_weak: &Weak<MainWindow>,
    state: &Arc<Mutex<BrowserState>>,
    fallback_url: Option<String>,
    is_auto: bool,
) {
    let (port_raw, ui_url) = ui_weak
        .upgrade()
        .map(|ui| {
            let u = if !ui.get_final_url().is_empty() {
                ui.get_final_url().to_string()
            } else {
                ui.get_target_url().to_string()
            };
            (ui.get_cdp_port().to_string(), u)
        })
        .unwrap_or_else(|| (cdp::DEFAULT_CDP_PORT.to_string(), String::new()));

    let port = ui_weak
        .upgrade()
        .map(|ui| webview_sync::effective_cdp_port(&ui, state))
        .unwrap_or_else(|| cdp::parse_port(&port_raw).unwrap_or(cdp::DEFAULT_CDP_PORT));
    let active_ws = state
        .lock()
        .ok()
        .and_then(|g| g.active_cdp_ws_url.clone());
    let target_url = fallback_url.filter(|s| !s.trim().is_empty()).or_else(|| {
        if !ui_url.trim().is_empty() {
            Some(ui_url)
        } else {
            None
        }
    });

    if active_ws.is_none() && target_url.is_none() {
        return;
    }

    let use_cdp = active_ws.is_some();
    if let Some(ui) = ui_weak.upgrade() {
        ui.set_is_preview_busy(true);
        if !is_auto {
            ui.set_error_message("".into());
        }
        ui.set_preview_note(
            if use_cdp {
                format!("Capturing live preview from 127.0.0.1:{}...", port)
            } else {
                "Rendering live preview in background...".to_string()
            }
            .into(),
        );
    }

    let win_done = ui_weak.clone();
    let expected_url = target_url.clone();
    tokio::spawn(async move {
        let outcome = if use_cdp {
            cdp::capture_screenshot_via_cdp(port, active_ws.as_deref()).await
        } else if let Some(url) = target_url {
            cdp::capture_headless_screenshot(&url).await
        } else {
            Err("Enter a valid http:// or https:// URL first.".into())
        };

        let _ = slint::invoke_from_event_loop(move || {
            if let Some(ui) = win_done.upgrade() {
                ui.set_is_preview_busy(false);
                // Ignore stale screenshot if user already navigated to a different URL
                if let Some(ref exp) = expected_url {
                    let current = ui.get_final_url().to_string();
                    if !current.is_empty() && current != *exp && !use_cdp {
                        return;
                    }
                }
                match outcome {
                    Ok(shot) => {
                        let buf = SharedPixelBuffer::<Rgba8Pixel>::clone_from_slice(
                            &shot.rgba,
                            shot.width,
                            shot.height,
                        );
                        ui.set_preview_image(Image::from_rgba8(buf));
                        ui.set_has_preview_image(true);
                        ui.set_preview_mode("web".into());
                        ui.set_preview_note(
                            if use_cdp {
                                format!(
                                    "{}×{} · Live — Click preview to pick element",
                                    shot.viewport_width as i32,
                                    shot.viewport_height as i32
                                )
                            } else {
                                format!(
                                    "{}×{} · Live Preview — Click any tool below",
                                    shot.viewport_width as i32,
                                    shot.viewport_height as i32
                                )
                            }
                            .into(),
                        );
                    }
                    Err(err) => {
                        ui.set_preview_mode("web".into());
                        ui.set_preview_note(err.clone().into());
                        if !is_auto {
                            ui.set_error_message(err.into());
                        }
                    }
                }
            }
        });
    });
}

#[tokio::main]
async fn main() -> Result<(), slint::PlatformError> {
    let mut reg = ModuleRegistry::new();
    register_default_modules(&mut reg);
    let registry = Arc::new(reg);
    let mut initial_state = BrowserState::new();
    initial_state.recent_urls = load_recent_urls();
    let browser_state = Arc::new(Mutex::new(initial_state));

    let window = MainWindow::new()?;
    let init_prefs = load_ui_prefs();
    window.global::<Theme>().set_dark_mode(init_prefs.dark_mode);
    window.set_sidebar_open(init_prefs.sidebar_open);
    window.set_nav_mode(init_prefs.nav_mode.into());
    window.set_dock_minimized(init_prefs.dock_minimized);
    window.set_dock_offset_x(init_prefs.dock_offset_x);
    window.set_dock_offset_y(init_prefs.dock_offset_y);
    window.set_app_version(version::full_version_label().into());
    if let Ok(guard) = browser_state.lock() {
        sync_browser_ui(&window, &registry, &guard);
    }

    // Collapsible sidebar toggle (persisted locally)
    let win_sidebar = window.as_weak();
    let state_sidebar = Arc::clone(&browser_state);
    window.on_toggle_sidebar(move || {
        if let Some(ui) = win_sidebar.upgrade() {
            let next = !ui.get_sidebar_open();
            ui.set_sidebar_open(next);
            save_current_ui_prefs(&ui);
            webview_sync::sync(&ui, &state_sidebar);
        }
    });

    // Navigation layout switcher ("dock" | "sidebar", persisted locally)
    let win_nav_mode = window.as_weak();
    let state_nav_mode = Arc::clone(&browser_state);
    window.on_set_nav_mode(move |mode| {
        if let Some(ui) = win_nav_mode.upgrade() {
            let normalized = normalize_nav_mode(mode.as_str());
            ui.set_nav_mode(normalized.into());
            ui.set_settings_open(false);
            save_current_ui_prefs(&ui);
            webview_sync::sync(&ui, &state_nav_mode);
        }
    });

    // Floating dock minimize / expand toggle (persisted locally)
    let win_dock_min = window.as_weak();
    let state_dock_min = Arc::clone(&browser_state);
    window.on_toggle_dock_minimized(move || {
        if let Some(ui) = win_dock_min.upgrade() {
            let next = !ui.get_dock_minimized();
            ui.set_dock_minimized(next);
            save_current_ui_prefs(&ui);
            webview_sync::sync(&ui, &state_dock_min);
        }
    });

    // Persist clamped floating dock drag offset
    let win_dock_pos = window.as_weak();
    window.on_update_dock_offset(move |ox, oy| {
        if let Some(ui) = win_dock_pos.upgrade() {
            let clamped_x = clamp_dock_offset(ox);
            let clamped_y = clamp_dock_offset(oy);
            if (clamped_x - ox).abs() > f32::EPSILON {
                ui.set_dock_offset_x(clamped_x);
            }
            if (clamped_y - oy).abs() > f32::EPSILON {
                ui.set_dock_offset_y(clamped_y);
            }
            save_current_ui_prefs(&ui);
        }
    });

    // Light / dark theme toggle (global Theme tokens, persisted locally)
    let win_theme = window.as_weak();
    window.on_toggle_theme(move || {
        if let Some(ui) = win_theme.upgrade() {
            let theme = ui.global::<Theme>();
            let next_dark = !theme.get_dark_mode();
            theme.set_dark_mode(next_dark);
            save_current_ui_prefs(&ui);
        }
    });

    // Track address bar typing in active tab
    let state_edit = Arc::clone(&browser_state);
    let win_edit = window.as_weak();
    window.on_url_edited(move |val| {
        let text = val.to_string();
        if let Ok(mut guard) = state_edit.lock() {
            if let Some(tab) = guard.active_tab_mut() {
                tab.url_input = text.clone();
            }
        }
        if let Some(ui) = win_edit.upgrade() {
            ui.set_is_secure(text.trim().to_ascii_lowercase().starts_with("https://"));
        }
    });

    // Clear active tab URL input
    let win_clear = window.as_weak();
    let reg_clear = Arc::clone(&registry);
    let state_clear = Arc::clone(&browser_state);
    window.on_clear_url(move || {
        if let Ok(mut guard) = state_clear.lock() {
            if let Some(tab) = guard.active_tab_mut() {
                tab.url_input.clear();
                tab.error_message.clear();
            }
            if let Some(ui) = win_clear.upgrade() {
                sync_browser_ui(&ui, &reg_clear, &guard);
            }
        }
    });

    // Clear recent inspections history
    let win_clear_hist = window.as_weak();
    let reg_clear_hist = Arc::clone(&registry);
    let state_clear_hist = Arc::clone(&browser_state);
    window.on_clear_history(move || {
        if let Ok(mut guard) = state_clear_hist.lock() {
            guard.recent_urls.clear();
            save_recent_urls(&guard.recent_urls);
            if let Some(ui) = win_clear_hist.upgrade() {
                sync_browser_ui(&ui, &reg_clear_hist, &guard);
            }
        }
    });

    // Track active DevTools tab selection per browser tab
    let state_mod = Arc::clone(&browser_state);
    window.on_select_module(move |mod_id| {
        if let Ok(mut guard) = state_mod.lock() {
            if let Some(tab) = guard.active_tab_mut() {
                tab.active_module = mod_id.to_string();
            }
        }
    });

    // Inspect URL in active tab (same already-loaded URL opens Relative Popup Modal)
    let win_inspect = window.as_weak();
    let reg_inspect = Arc::clone(&registry);
    let state_inspect = Arc::clone(&browser_state);
    window.on_inspect_url(move |url| {
        let typed = url.to_string();
        let trimmed = typed.trim();
        let already_loaded = state_inspect.lock().ok().and_then(|g| {
            let tab = g.active_tab()?;
            let report = tab.report.as_ref()?;
            let norm = normalize_url(trimmed);
            if !trimmed.is_empty()
                && norm.trim_end_matches('/') == report.final_url.trim_end_matches('/')
            {
                Some(())
            } else {
                None
            }
        });
        if already_loaded.is_some() {
            if let Some(ui) = win_inspect.upgrade() {
                ui.set_inspector_open(true);
                if ui.get_inspect_layout().as_str() != "split" {
                    ui.set_inspect_layout("floating".into());
                }
            }
            return;
        }
        let active_id = state_inspect.lock().map(|g| g.active_tab_id).unwrap_or(1);
        if let Some(ui) = win_inspect.upgrade() {
            if ui.get_inspect_layout().as_str() != "split" {
                ui.set_inspector_open(false);
                ui.set_inspect_layout("standard".into());
            }
        }
        trigger_inspection(
            win_inspect.clone(),
            Arc::clone(&reg_inspect),
            Arc::clone(&state_inspect),
            active_id,
            typed,
            true,
            false,
        );
    });

    // Reload active tab
    let win_reload = window.as_weak();
    let reg_reload = Arc::clone(&registry);
    let state_reload = Arc::clone(&browser_state);
    window.on_reload_tab(move || {
        let target = state_reload.lock().ok().and_then(|g| {
            g.active_tab().map(|t| (t.id, t.url_input.clone()))
        });
        if let Some((tab_id, url)) = target {
            trigger_inspection(
                win_reload.clone(),
                Arc::clone(&reg_reload),
                Arc::clone(&state_reload),
                tab_id,
                url,
                false,
                false,
            );
        }
    });

    // Hard Reload active tab (bypass cache + clear cached preview image)
    let win_hard_reload = window.as_weak();
    let reg_hard_reload = Arc::clone(&registry);
    let state_hard_reload = Arc::clone(&browser_state);
    window.on_hard_reload_tab(move || {
        if let Some(ui) = win_hard_reload.upgrade() {
            ui.set_has_preview_image(false);
            ui.set_preview_note("Bypassing cache and reloading...".into());
        }
        let target = state_hard_reload.lock().ok().and_then(|g| {
            g.active_tab().map(|t| (t.id, t.url_input.clone()))
        });
        if let Some((tab_id, url)) = target {
            trigger_inspection(
                win_hard_reload.clone(),
                Arc::clone(&reg_hard_reload),
                Arc::clone(&state_hard_reload),
                tab_id,
                url,
                false,
                true,
            );
        }
    });

    // History Back
    let win_back = window.as_weak();
    let reg_back = Arc::clone(&registry);
    let state_back = Arc::clone(&browser_state);
    window.on_go_back(move || {
        let target = state_back.lock().ok().and_then(|mut g| {
            let tab = g.active_tab_mut()?;
            if !tab.can_go_back() {
                return None;
            }
            tab.history_index -= 1;
            let url = tab.history[tab.history_index as usize].clone();
            Some((tab.id, url))
        });
        if let Some((tab_id, url)) = target {
            trigger_inspection(
                win_back.clone(),
                Arc::clone(&reg_back),
                Arc::clone(&state_back),
                tab_id,
                url,
                false,
                false,
            );
        }
    });

    // History Forward
    let win_fwd = window.as_weak();
    let reg_fwd = Arc::clone(&registry);
    let state_fwd = Arc::clone(&browser_state);
    window.on_go_forward(move || {
        let target = state_fwd.lock().ok().and_then(|mut g| {
            let tab = g.active_tab_mut()?;
            if !tab.can_go_forward() {
                return None;
            }
            tab.history_index += 1;
            let url = tab.history[tab.history_index as usize].clone();
            Some((tab.id, url))
        });
        if let Some((tab_id, url)) = target {
            trigger_inspection(
                win_fwd.clone(),
                Arc::clone(&reg_fwd),
                Arc::clone(&state_fwd),
                tab_id,
                url,
                false,
                false,
            );
        }
    });

    // New tab
    let win_new = window.as_weak();
    let reg_new = Arc::clone(&registry);
    let state_new = Arc::clone(&browser_state);
    window.on_new_tab(move || {
        if let Ok(mut guard) = state_new.lock() {
            let id = guard.next_tab_id;
            guard.next_tab_id += 1;
            guard.tabs.push(TabSession::new(id));
            guard.active_tab_id = id;
            if let Some(ui) = win_new.upgrade() {
                sync_browser_ui(&ui, &reg_new, &guard);
                drop(guard);
                webview_sync::sync(&ui, &state_new);
            }
        }
    });

    // Switch active tab
    let win_sel = window.as_weak();
    let reg_sel = Arc::clone(&registry);
    let state_sel = Arc::clone(&browser_state);
    window.on_select_tab(move |tab_id| {
        if let Ok(mut guard) = state_sel.lock() {
            if guard.tabs.iter().any(|t| t.id == tab_id) {
                guard.active_tab_id = tab_id;
                if let Some(ui) = win_sel.upgrade() {
                    sync_browser_ui(&ui, &reg_sel, &guard);
                    drop(guard);
                    webview_sync::sync(&ui, &state_sel);
                }
            }
        }
    });

    // Close tab
    let win_close = window.as_weak();
    let reg_close = Arc::clone(&registry);
    let state_close = Arc::clone(&browser_state);
    window.on_close_tab(move |tab_id| {
        if let Ok(mut guard) = state_close.lock() {
            if guard.tabs.len() <= 1 {
                return;
            }
            if let Some(pos) = guard.tabs.iter().position(|t| t.id == tab_id) {
                guard.tabs.remove(pos);
                if guard.active_tab_id == tab_id {
                    let fallback = pos.saturating_sub(1);
                    guard.active_tab_id = guard.tabs[fallback].id;
                }
                if let Some(ui) = win_close.upgrade() {
                    sync_browser_ui(&ui, &reg_close, &guard);
                    drop(guard);
                    webview_sync::sync(&ui, &state_close);
                }
            }
        }
    });

    // Export active tab report to JSON
    let state_export = Arc::clone(&browser_state);
    let win_export = window.as_weak();
    window.on_export_json(move || {
        if let Ok(guard) = state_export.lock() {
            if let Some(report) = guard.active_tab().and_then(|t| t.report.as_ref()) {
                if let Ok(json) = serde_json::to_string_pretty(report) {
                    let filename = format!("wedebug-report-v{}.json", version::APP_VERSION);
                    let _ = std::fs::write(&filename, json);
                    if let Some(ui) = win_export.upgrade() {
                        ui.set_status_summary(format!("Exported {}", filename).into());
                    }
                }
            }
        }
    });

    // Attach to local Edge/Chrome/WebView2 remote debugging port (0 MB bundled browser engine)
    let win_cdp = window.as_weak();
    let state_cdp = Arc::clone(&browser_state);
    window.on_attach_cdp(move || {
        let port_raw = win_cdp
            .upgrade()
            .map(|ui| ui.get_cdp_port().to_string())
            .unwrap_or_else(|| cdp::DEFAULT_CDP_PORT.to_string());
        let port = match cdp::parse_port(&port_raw) {
            Ok(p) => p,
            Err(err) => {
                if let Some(ui) = win_cdp.upgrade() {
                    ui.set_error_message(err.into());
                }
                return;
            }
        };

        if let Some(ui) = win_cdp.upgrade() {
            ui.set_is_cdp_busy(true);
            ui.set_error_message("".into());
            ui.set_cdp_status(format!("Connecting to 127.0.0.1:{}...", port).into());
        }
        let win_cdp_done = win_cdp.clone();
        let state_cdp_save = Arc::clone(&state_cdp);
        tokio::spawn(async move {
            let outcome = cdp::attach_and_capture(port).await;
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = win_cdp_done.upgrade() {
                    ui.set_is_cdp_busy(false);
                    match outcome {
                        Ok(snapshot) => {
                            if let Ok(mut guard) = state_cdp_save.lock() {
                                guard.active_cdp_ws_url = Some(snapshot.active_ws_url.clone());
                                guard.embedded_cdp_port = None;
                            }
                            apply_cdp_snapshot(&ui, &snapshot);
                            ui.set_active_module("console".into());
                            ui.set_inspector_open(true);
                            if ui.get_inspect_layout().as_str() != "split" {
                                ui.set_inspect_layout("floating".into());
                            }
                            webview_sync::sync(&ui, &state_cdp_save);
                        }
                        Err(err) => {
                            ui.set_cdp_status("".into());
                            ui.set_error_message(err.into());
                        }
                    }
                }
            });
        });
    });

    // Detach live CDP status and restore active tab's static HTTP report
    let win_detach = window.as_weak();
    let reg_detach = Arc::clone(&registry);
    let state_detach = Arc::clone(&browser_state);
    window.on_detach_cdp(move || {
        if let Some(ui) = win_detach.upgrade() {
            ui.set_cdp_status("".into());
            ui.set_has_preview_image(false);
            ui.set_preview_note("".into());
            if let Ok(mut guard) = state_detach.lock() {
                guard.active_cdp_ws_url = None;
                guard.embedded_cdp_port = None;
                sync_browser_ui(&ui, &reg_detach, &guard);
            }
            webview_sync::sync(&ui, &state_detach);
        }
    });

    // Clear visible Console items
    let win_clear_con = window.as_weak();
    window.on_clear_console(move || {
        if let Some(ui) = win_clear_con.upgrade() {
            ui.set_console_items(ModelRc::new(VecModel::from(Vec::<DiagnosticItem>::new())));
            ui.set_status_summary("Console cleared".into());
        }
    });

    // Copy any single row value/finding directly to Windows clipboard (zero extra crates)
    let win_copy = window.as_weak();
    window.on_copy_text(move |text| {
        let ok = native_frame::copy_to_clipboard(text.as_str());
        if let Some(ui) = win_copy.upgrade() {
            ui.set_status_summary(if ok {
                "Copied to clipboard".into()
            } else {
                "Nothing to copy".into()
            });
        }
    });

    // Copy all visible Console entries cleanly formatted
    let win_copy_con = window.as_weak();
    window.on_copy_console(move || {
        let Some(ui) = win_copy_con.upgrade() else { return };
        let items = ui.get_console_items();
        let mut lines = Vec::with_capacity(items.row_count());
        for i in 0..items.row_count() {
            if let Some(entry) = items.row_data(i) {
                let head = format!(
                    "[{}] {} — {}",
                    entry.severity.to_ascii_uppercase(),
                    entry.code,
                    entry.message
                );
                if entry.detail.is_empty() {
                    lines.push(head);
                } else {
                    lines.push(format!("{}\n{}", head, entry.detail));
                }
            }
        }
        let joined = lines.join("\n\n");
        let ok = native_frame::copy_to_clipboard(&joined);
        ui.set_status_summary(if ok {
            "Copied all console entries".into()
        } else {
            "Console is empty".into()
        });
    });

    // Evaluate JS expression directly on attached local loopback CDP tab
    let win_eval = window.as_weak();
    let state_eval = Arc::clone(&browser_state);
    window.on_eval_cdp(move |raw_expr| {
        let expr = raw_expr.to_string();
        let port_raw = win_eval
            .upgrade()
            .map(|ui| ui.get_cdp_port().to_string())
            .unwrap_or_else(|| cdp::DEFAULT_CDP_PORT.to_string());
        let port = match win_eval.upgrade() {
            Some(ui) => webview_sync::effective_cdp_port(&ui, &state_eval),
            None => match cdp::parse_port(&port_raw) {
                Ok(p) => p,
                Err(err) => {
                    if let Some(ui) = win_eval.upgrade() {
                        ui.set_error_message(err.into());
                    }
                    return;
                }
            },
        };
        let active_ws = state_eval
            .lock()
            .ok()
            .and_then(|g| g.active_cdp_ws_url.clone());

        if let Some(ui) = win_eval.upgrade() {
            ui.set_is_eval_busy(true);
            ui.set_error_message("".into());
        }
        let win_eval_done = win_eval.clone();
        tokio::spawn(async move {
            let outcome = cdp::evaluate_expression(port, active_ws.as_deref(), &expr).await;
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = win_eval_done.upgrade() {
                    ui.set_is_eval_busy(false);
                    match outcome {
                        Ok(entry) => {
                            let existing = ui.get_console_items();
                            let mut rows: Vec<DiagnosticItem> = Vec::with_capacity(existing.row_count() + 1);
                            rows.push(DiagnosticItem {
                                severity: entry.severity.into(),
                                code: entry.code.into(),
                                message: entry.message.into(),
                                detail: entry.detail.into(),
                            });
                            for i in 0..existing.row_count() {
                                if let Some(item) = existing.row_data(i) {
                                    rows.push(item);
                                }
                            }
                            ui.set_console_items(ModelRc::new(VecModel::from(rows)));
                            ui.set_console_expr("".into());
                        }
                        Err(err) => {
                            ui.set_error_message(err.into());
                        }
                    }
                }
            });
        });
    });

    // Custom frameless titlebar controls (deferred native Win32 drag & fallback resize + caption actions)
    let win_drag = window.as_weak();
    window.on_start_drag_window(move || {
        native_frame::schedule_nc_action(&win_drag, native_frame::HTCAPTION);
    });

    let win_resize = window.as_weak();
    window.on_start_resize_window(move |dir| {
        let hit = match dir.as_str() {
            "n" => native_frame::HTTOP,
            "s" => native_frame::HTBOTTOM,
            "e" => native_frame::HTRIGHT,
            "w" => native_frame::HTLEFT,
            "ne" => native_frame::HTTOPRIGHT,
            "nw" => native_frame::HTTOPLEFT,
            "se" => native_frame::HTBOTTOMRIGHT,
            "sw" => native_frame::HTBOTTOMLEFT,
            _ => return,
        };
        native_frame::schedule_nc_action(&win_resize, hit);
    });

    let win_min = window.as_weak();
    window.on_minimize_window(move || {
        if let Some(ui) = win_min.upgrade() {
            native_frame::minimize(ui.window());
        }
    });

    let win_max = window.as_weak();
    window.on_toggle_maximize(move || {
        if let Some(ui) = win_max.upgrade() {
            let next = native_frame::toggle_maximize(ui.window());
            ui.set_is_maximized(next);
        }
    });

    let win_close_app = window.as_weak();
    window.on_close_window(move || {
        if let Some(ui) = win_close_app.upgrade() {
            native_frame::close(ui.window());
            let _ = ui.hide();
        }
        let _ = slint::quit_event_loop();
    });

    // Discover all open mobile WebView / Chrome Android / desktop CDP targets on loopback port
    let win_scan = window.as_weak();
    window.on_scan_cdp_targets(move || {
        let port_raw = win_scan
            .upgrade()
            .map(|ui| ui.get_cdp_port().to_string())
            .unwrap_or_else(|| cdp::DEFAULT_CDP_PORT.to_string());
        let port = match cdp::parse_port(&port_raw) {
            Ok(p) => p,
            Err(err) => {
                if let Some(ui) = win_scan.upgrade() {
                    ui.set_error_message(err.into());
                }
                return;
            }
        };
        if let Some(ui) = win_scan.upgrade() {
            ui.set_is_scan_busy(true);
            ui.set_error_message("".into());
            ui.set_remote_note(format!("Scanning 127.0.0.1:{} for mobile and browser targets...", port).into());
        }
        let win_scan_done = win_scan.clone();
        tokio::spawn(async move {
            let outcome = cdp::list_targets(port).await;
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = win_scan_done.upgrade() {
                    ui.set_is_scan_busy(false);
                    match outcome {
                        Ok(list) => {
                            let count = list.len();
                            let mapped: Vec<CdpTargetItem> = list
                                .into_iter()
                                .map(|t| CdpTargetItem {
                                    title: t.title.into(),
                                    url: t.url.into(),
                                    target_type: t.target_type.into(),
                                    ws_url: t.ws_url.into(),
                                })
                                .collect();
                            ui.set_cdp_targets(ModelRc::new(VecModel::from(mapped)));
                            ui.set_remote_note(
                                format!("Found {} debuggable target(s) on 127.0.0.1:{}.", count, port).into(),
                            );
                        }
                        Err(err) => {
                            ui.set_cdp_targets(ModelRc::new(VecModel::from(Vec::<CdpTargetItem>::new())));
                            ui.set_remote_note("".into());
                            ui.set_error_message(err.into());
                        }
                    }
                }
            });
        });
    });

    // Attach directly to a selected mobile WebView or browser tab target
    let win_attach_one = window.as_weak();
    let state_attach_one = Arc::clone(&browser_state);
    window.on_attach_cdp_target(move |ws_url, title, url| {
        let ws = ws_url.to_string();
        let t = title.to_string();
        let u = url.to_string();
        if let Some(ui) = win_attach_one.upgrade() {
            ui.set_is_cdp_busy(true);
            ui.set_error_message("".into());
            ui.set_cdp_status(format!("Attaching to {}...", t).into());
        }
        let win_done = win_attach_one.clone();
        let state_attach_save = Arc::clone(&state_attach_one);
        tokio::spawn(async move {
            let outcome = cdp::attach_target_by_ws(&ws, &t, &u).await;
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = win_done.upgrade() {
                    ui.set_is_cdp_busy(false);
                    match outcome {
                        Ok(snapshot) => {
                            if let Ok(mut guard) = state_attach_save.lock() {
                                guard.active_cdp_ws_url = Some(snapshot.active_ws_url.clone());
                                guard.embedded_cdp_port = None;
                            }
                            apply_cdp_snapshot(&ui, &snapshot);
                            ui.set_active_module("console".into());
                            ui.set_inspector_open(true);
                            if ui.get_inspect_layout().as_str() != "split" {
                                ui.set_inspect_layout("floating".into());
                            }
                            webview_sync::sync(&ui, &state_attach_save);
                        }
                        Err(err) => {
                            ui.set_cdp_status("".into());
                            ui.set_error_message(err.into());
                        }
                    }
                }
            });
        });
    });

    // Check USB-connected Android devices using free Android Platform-Tools (`adb devices -l`)
    let win_adb = window.as_weak();
    window.on_check_adb(move || {
        if let Some(ui) = win_adb.upgrade() {
            ui.set_error_message("".into());
            ui.set_remote_note("Checking USB-connected Android devices via ADB...".into());
        }
        let win_adb_done = win_adb.clone();
        tokio::spawn(async move {
            let outcome = tokio::task::spawn_blocking(cdp::check_adb_devices)
                .await
                .unwrap_or_else(|_| Err("ADB check task failed.".to_string()));
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = win_adb_done.upgrade() {
                    match outcome {
                        Ok(entries) => {
                            let mapped: Vec<KeyValueItem> = entries
                                .into_iter()
                                .map(|r| KeyValueItem {
                                    key: r.key.into(),
                                    value: r.value.into(),
                                    note: r.note.into(),
                                })
                                .collect();
                            let count = mapped.len();
                            ui.set_adb_items(ModelRc::new(VecModel::from(mapped)));
                            ui.set_remote_note(format!("ADB check finished ({} row(s)).", count).into());
                        }
                        Err(err) => {
                            ui.set_remote_note("".into());
                            ui.set_error_message(err.into());
                        }
                    }
                }
            });
        });
    });

    // Inspect Mode: Preview-First ("standard") / Split View ("split") / Relative Popup Modal ("floating")
    let win_layout = window.as_weak();
    let state_layout = Arc::clone(&browser_state);
    window.on_set_inspect_layout(move |mode| {
        if let Some(ui) = win_layout.upgrade() {
            let next = mode.to_string();
            let opening_popup = next == "floating";
            if next == "standard" {
                ui.set_is_pick_mode(false);
                ui.set_inspector_open(false);
            } else {
                ui.set_inspector_open(true);
            }
            ui.set_inspect_layout(next.into());
            webview_sync::sync(&ui, &state_layout);
            if opening_popup && !ui.get_has_preview_image() && !ui.get_is_preview_busy() {
                trigger_preview_capture(&win_layout, &state_layout, None, true);
            }
        }
    });

    // Keep embedded WebView2 bounds & visibility synced when overlays/settings toggle
    let win_sync = window.as_weak();
    let state_sync = Arc::clone(&browser_state);
    window.on_sync_webview(move || {
        if let Some(ui) = win_sync.upgrade() {
            webview_sync::sync(&ui, &state_sync);
        }
    });

    // Toggle click-to-select Element Pick Mode
    let win_pick = window.as_weak();
    let state_pick = Arc::clone(&browser_state);
    window.on_toggle_pick_mode(move || {
        let cdp_attached = state_pick
            .lock()
            .ok()
            .and_then(|g| g.active_cdp_ws_url.as_ref().map(|_| ()))
            .is_some();
        if let Some(ui) = win_pick.upgrade() {
            let next = !ui.get_is_pick_mode();
            ui.set_is_pick_mode(next);
            if next && !cdp_attached {
                ui.set_preview_mode("dom".into());
            }
        }
    });

    // Select an element node from Preview DOM Map or Elements outline
    let win_sel_el = window.as_weak();
    window.on_select_element(move |idx, selector, detail| {
        if let Some(ui) = win_sel_el.upgrade() {
            ui.set_selected_element_index(idx);
            ui.set_selected_element_selector(selector);
            ui.set_selected_element_detail(detail);
            if idx >= 0 {
                ui.set_active_module("elements".into());
                ui.set_inspector_open(true);
                if ui.get_inspect_layout().as_str() != "split" {
                    ui.set_inspect_layout("floating".into());
                }
            }
        }
    });

    // Trigger real browser/mobile WebView click-to-select via CDP Overlay.setInspectMode
    let win_cdp_pick = window.as_weak();
    let state_cdp_pick = Arc::clone(&browser_state);
    window.on_pick_element_cdp(move || {
        let port_raw = win_cdp_pick
            .upgrade()
            .map(|ui| ui.get_cdp_port().to_string())
            .unwrap_or_else(|| cdp::DEFAULT_CDP_PORT.to_string());
        let port = match win_cdp_pick.upgrade() {
            Some(ui) => webview_sync::effective_cdp_port(&ui, &state_cdp_pick),
            None => match cdp::parse_port(&port_raw) {
                Ok(p) => p,
                Err(err) => {
                    if let Some(ui) = win_cdp_pick.upgrade() {
                        ui.set_error_message(err.into());
                    }
                    return;
                }
            },
        };
        let active_ws = state_cdp_pick
            .lock()
            .ok()
            .and_then(|g| g.active_cdp_ws_url.clone());

        if let Some(ui) = win_cdp_pick.upgrade() {
            ui.set_is_cdp_pick_busy(true);
            ui.set_error_message("".into());
            ui.set_cdp_status(format!("Click any element in the attached browser (127.0.0.1:{})...", port).into());
        }
        let win_done = win_cdp_pick.clone();
        tokio::spawn(async move {
            let outcome = cdp::pick_element_via_cdp(port, active_ws.as_deref()).await;
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = win_done.upgrade() {
                    ui.set_is_cdp_pick_busy(false);
                    match outcome {
                        Ok(picked) => {
                            ui.set_selected_element_index(0);
                            ui.set_selected_element_selector(picked.key.clone().into());
                            ui.set_selected_element_detail(picked.value.clone().into());
                            ui.set_cdp_status(format!("Picked element: {}", picked.key).into());
                            ui.set_active_module("elements".into());
                            ui.set_inspector_open(true);
                            if ui.get_inspect_layout().as_str() != "split" {
                                ui.set_inspect_layout("floating".into());
                            }
                        }
                        Err(err) => {
                            ui.set_error_message(err.into());
                        }
                    }
                }
            });
        });
    });

    // Web Preview Mode switcher ("web" | "dom")
    let win_pm = window.as_weak();
    let state_pm = Arc::clone(&browser_state);
    window.on_set_preview_mode(move |mode| {
        if let Some(ui) = win_pm.upgrade() {
            ui.set_preview_mode(mode);
            webview_sync::sync(&ui, &state_pm);
        }
    });

    // Capture live PNG Web Preview screenshot (CDP when attached, otherwise silent headless render)
    let win_shot = window.as_weak();
    let state_shot = Arc::clone(&browser_state);
    window.on_capture_preview(move || {
        trigger_preview_capture(&win_shot, &state_shot, None, false);
    });

    // Launch real system Edge/Chrome/Brave clean App Window with CDP enabled
    let win_app_win = window.as_weak();
    window.on_open_app_preview(move || {
        let Some(ui) = win_app_win.upgrade() else { return };
        let url_raw = if !ui.get_final_url().is_empty() {
            ui.get_final_url().to_string()
        } else {
            ui.get_target_url().to_string()
        };
        let port = match cdp::parse_port(&ui.get_cdp_port().to_string()) {
            Ok(p) => p,
            Err(err) => {
                ui.set_error_message(err.into());
                return;
            }
        };
        match cdp::launch_app_preview_window(&url_raw, port) {
            Ok(msg) => {
                ui.set_preview_note(msg.into());
                ui.set_error_message("".into());
            }
            Err(err) => {
                ui.set_error_message(err.into());
            }
        }
    });

    // Click directly on the Web Preview screenshot to pick the real DOM element via CDP
    let win_pt = window.as_weak();
    let state_pt = Arc::clone(&browser_state);
    window.on_pick_preview_point(move |nx, ny| {
        let port_raw = win_pt
            .upgrade()
            .map(|ui| ui.get_cdp_port().to_string())
            .unwrap_or_else(|| cdp::DEFAULT_CDP_PORT.to_string());
        let port = match win_pt.upgrade() {
            Some(ui) => webview_sync::effective_cdp_port(&ui, &state_pt),
            None => match cdp::parse_port(&port_raw) {
                Ok(p) => p,
                Err(err) => {
                    if let Some(ui) = win_pt.upgrade() {
                        ui.set_error_message(err.into());
                    }
                    return;
                }
            },
        };
        let active_ws = state_pt
            .lock()
            .ok()
            .and_then(|g| g.active_cdp_ws_url.clone());

        let win_pt_done = win_pt.clone();
        tokio::spawn(async move {
            let outcome = cdp::pick_element_at_point_via_cdp(port, active_ws.as_deref(), nx, ny).await;
            let _ = slint::invoke_from_event_loop(move || {
                if let Some(ui) = win_pt_done.upgrade() {
                    match outcome {
                        Ok(picked) => {
                            ui.set_selected_element_index(0);
                            ui.set_selected_element_selector(picked.key.clone().into());
                            ui.set_selected_element_detail(picked.value.clone().into());
                            ui.set_preview_note(format!("Picked: {}", picked.key).into());
                            ui.set_active_module("elements".into());
                            ui.set_inspector_open(true);
                            if ui.get_inspect_layout().as_str() != "split" {
                                ui.set_inspect_layout("floating".into());
                            }
                        }
                        Err(err) => {
                            ui.set_preview_note(err.into());
                        }
                    }
                }
            });
        });
    });

    window.show()?;
    native_frame::install_resize_subclass(&window);
    window.run()
}
