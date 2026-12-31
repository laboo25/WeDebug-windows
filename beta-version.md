# WeDebug — Beta Version Roadmap (`beta-version.md`)

**Current Version:** `0.17.1-beta`  
**Previous Version:** `0.17.0-beta`  
**Version Structure:** `major update.add new feature.fix bugs`  
**GitHub Tag Policy:** Always unique (`v<version>`, automatically appending `-b<run_number>` if that tag already exists remotely)  
**Main Project:** `wedebug-native/` (Rust + Slint, MIT License)  
**Release Files (GitHub Release — no workflow artifact upload):**  
- Setup Installer: `WeDebug-v0.17.1-setup-x64.exe`  
- Portable Executable: `WeDebug-v0.17.1-portable-x64.exe`  

## Beta Phases Status

| Phase | Milestone | Status | Notes |
| --- | --- | --- | --- |
| Phase 1 | React Toolkit Module | Complete | Detects React, Next.js, Vue, Nuxt, Svelte, Angular, Astro, Vite, SSR/hydration roots, inline scripts, and bundle assets. |
| Phase 2 | Redux Toolkit & State Inspector | Complete | Detects and safely parses preloaded/hydration JSON state (`__NEXT_DATA__`, `__INITIAL_STATE__`, `__PRELOADED_STATE__`, `__NUXT__`, Redux/Zustand/Pinia markers) with slice breakdown. |
| Phase 3 | Lightroom Media & Audit Tools | Complete | Real rule-based audit across Media/Images, Typography, Color Tokens, Responsive Viewport, SEO, Accessibility, and Best Practices (no fake scores). |
| Phase 4 | Server, Runtime & API Probe | Complete | Detects origin servers/runtimes (Node/Express, Nginx, Cloudflare, ASP.NET, Django, etc.), inspects cookie flags, CORS, caching, and supports live `GET`/`HEAD`/`OPTIONS` endpoint probing. |
| Phase 5 | App Icon, Minimal UI & Unique Release Tags | Complete | Added external/internal robot SVG icon (`app-icon.svg` + CI `.ico`), refined minimal neutral theme, synced `0.3.0-beta`, and enforced unique GitHub Release tags in `.github/workflows/release.yml`. |
| Phase 6 | Browser-like UI & Multi-Tab Navigation | Complete | Redesigned both the native Rust + Slint app and simulator with browser tabs (`+`, switch, close), Back/Forward/Reload, rounded omnibox, horizontal DevTools tabs, and a minimal start page (bookmarks removed). |
| Phase 7 | UX-Friendly Debug Workflow | Complete | Added explicit `Inspect` & clear-URL (`×`) controls, 2px loading bar, clickable metric jump strip with semantic Status/Findings colors, debugger-first tab ordering, `Diagnostics` issue highlight, `Retry` button, `Recent inspections` history, `Ctrl+K` focus shortcut, and export toast feedback (`0.5.0-beta`). |
| Phase 8 | Lightweight DevTools & Loopback CDP Attach | Complete | Added `Elements`, `Console`, `Network`, `Cookies` (redacted), and `Storage` tabs plus pure-Rust loopback CDP Attach (`tokio-tungstenite`, 0 MB bundled browser engine) in `wedebug-native/` (`0.6.0-beta`). |
| Phase 9 | Complete Core DevTools Suite | Complete | Finished Node Inspector & CSS selector copy, Console search/clear/copy & live CDP JS Evaluate + `Log.entryAdded`, Network Request Inspector + live probe + cURL + `loadingFailed`, Cookie Audit Drawer & remediation copy, Storage keys/IndexedDB/CacheStorage/SW/Quota & WeDebug `localStorage` manager (`0.7.0-beta`). |
| Phase 10 | Custom Frameless Titlebar | Complete | Replaced OS titlebar with custom frameless titlebar (`no-frame: true`), drag-to-move, double-click maximize, and flush Windows-style Minimize/Maximize-Restore/Close controls (`0.8.0-beta`). |
| Phase 11 | Remote Mobile Debugging & UI Polish | Complete | Added dedicated `Remote` tab for Android WebView apps, Android Chrome, iOS Safari/WKWebView proxy, and desktop browsers using free `adb`/CDP; native target picker, USB ADB check, start-screen shortcut, and tab tooltips (`0.9.0-beta`). |
| Phase 12 | Inspect Mode (Split, Float & Element Picker) | Complete | Added `Standard`/`Split`/`Float` modes, draggable/resizable Floating DevTools, interactive zero-JS click-to-select DOM canvas + sandboxed HTML preview (`Alt+I`), bi-directional `Elements` Node Inspector sync, and native CDP `Overlay.setInspectMode` picker (`0.10.0-beta`). |
| Phase 13 | Native Titlebar, Resize & UI Polish | Complete | Pinned caption controls far-right, frameless 8-edge resize grips, expanded URL omnibox, moved `Pick`/`Split`/`Float` to DevTools strip & `Attach CDP` to `Console`, centered button icons, improved disabled contrast, and shortened tab labels (`0.10.1-beta`). |
| Phase 14 | Slint 1.9 Win32 Handle Build Fix | Complete | Replaced invalid `unstable-winit-030` feature with stable `raw-window-handle-06` + direct Win32 `ReleaseCapture`/`SendMessageW` for smooth drag & 8-edge resize. |
| Phase 15 | Web Preview & Accurate DevTools | Complete | Added real Web Preview options (native CDP screenshot + click-to-pick, Edge/Chrome App Window launcher, simulator styled `previewHtml` + Live Site + DOM Map), recursive nested `Elements` tree, safe CDP `Storage` scan, static key refs, and improved `Console` (`0.11.0-beta`). |
| Phase 16 | Lightweight Binary & Professional Polish | Complete | Removed unused `chrono` and `lucide-react` deps, enabled `panic = "abort"` for smaller Windows `.exe`, added seamless rounded active browser tabs, `100ms` micro-transitions, and a minimal `24px` status bar in both native and simulator (`0.11.1-beta`). |
| Phase 17 | Rust E0382 & Slint 1.19 Binding Loop Fix | Complete | Hoisted `Arc::clone(&browser_state)` outside `on_attach_cdp` / `on_attach_cdp_target` closures and broke all `is-compact` binding loops in `ui/main.slint` (`0.11.2-beta`). |
| Phase 18 | Status Bar Docking & Native Win32 Input Fix | Complete | Docked `24px` status bar flush at bottom of outer `VerticalLayout`, clipped viewport, fixed frozen input/tabs after `WM_NCLBUTTONDOWN` drag/resize via deferred call + `GetCursorPos` + `GetAsyncKeyState` + Slint `PointerReleased`/`PointerExited` reset, upgraded `Minimize`/`Maximize`/`Close` to direct Win32 calls, and cleared resize-grip overlap (`0.11.3-beta`). |
| Phase 19 | Flat macOS-Inspired Redesign & Remix Icons | Complete | Rebuilt both native Rust+Slint and simulator UI with flat `1px`-hairline dark/light tokens (`#0066d6` primary, `#0a84ff` accent), collapsible `220px` grouped sidebar, outline Remix Icons, `40px` title row with Windows `46×40` caption controls, `44px` toolbar with inline `Inspect` + `Port | Attach CDP` + `Pick | Split | Float`, centered `72×72` logo Welcome screen, and persisted theme/sidebar preferences (`0.12.0-beta`). |
| Phase 20 | Floating Bottom Dock & Layout Settings | Complete | Added draggable, minimizable Floating Bottom Dock mode (default) with `ri-draggable` grip, `8px` viewport clamping, double-click reset, grouped `1×24` dividers, `#111113` hover tooltips, shared `NAV_GROUPS` registry, toolbar Settings gear popover (`Bottom Dock` / `Sidebar` / `Dark` / `Light` / `Reset dock position`), and persisted `UiPrefs` (`0.13.0-beta`). |
| Phase 21 | Preview-First & Relative Popup Modal | Complete | Opening any website displays its full-viewport Preview immediately; clicking `Inspect`, picking an element, or selecting any Dock/Sidebar tool opens a polished, draggable, resizable **Relative Popup Modal** anchored above the dock (with `Escape`/`×` close back to unobstructed preview) and one-click **Split View** switching (`0.14.0-beta`). |
| Phase 22 | Clean DevTools, Copy/Select, Compact Dock & Smooth Resize | Complete | Redesigned Console (`All | Errors | Warnings | Info | Logs`, `3px` stripes, collapsible Live CDP), cleaned raw jargon across all tools, added reusable `CopyButton` + text selection + zero-crate Win32 UTF-16 clipboard copy, standardized Floating Dock to `40px` height / `30px` buttons / `15px` icons, and implemented thread-safe Win32 `WndProc` subclass (`WM_NCHITTEST`, `WM_GETMINMAXINFO`, `WM_SIZE`, `WM_EXITSIZEMOVE`) for smooth native resizing (`0.15.0-beta`). |
| Phase 23 | Modern Typography, Universal Copy, Hard Reload & URL Arrow | Complete | Added & bound `Inter` (UI/Display), `JetBrains Mono` (data/logs/selectors), and `Consolas` (code/eval/ports), completed text selection & Copy across every remaining tool module (plus native Selected Element `Copy`), added hold (`480ms`) & right-click **Hard Reload** (bypass cache) menu on Refresh, replaced inline URL `Inspect` button with a compact primary **Arrow** button, and cleaned professional naming (`0.16.0-beta`). |
| Phase 24 | Full UI Layout Polish & Screenshot Alignment Fixes | Complete | Fixed stretched `ActionButton`s (Preview toolbar, empty state, Popup `Split`), prevented Popup modal overlapping the Preview toolbar (`popup-top-clearance: 48px`), redesigned compact hairline Console/Diagnostic rows (`vertical-stretch: 0` + `alignment: start`), centered `Port \| 9222 \| Attach CDP` vertically, tightened Metric strip & Preview empty state, synced exact `542px` dock width, and reset legacy skewed dock offsets (`0.16.1-beta`). |
| Phase 25 | Browser-Like Instant Preview & Direct Tool Popup | Complete | Auto-shows **Page Preview** (title, URL, status, metrics, clickable DOM structure) immediately on URL hit — or auto-captures **Live Screen** when CDP is attached — full-bleed browser preview with floated bar inside, centered Relative Popup Modal displaying each tool's data directly (Metric Strip scoped to `Overview`), and simulator `FloatingDevTools` toolbar clearance (`0.16.2-beta`). |
| Phase 26 | Slint Build Error & Deadlock Fix | Complete | Removed conflicting `width: 56px;` on Popup `Split` `ActionButton`, fixed `MutexGuard` deadlock before `ui.invoke_capture_preview()`, completed full Slint/Rust static audit, and bumped version to `0.16.3-beta`. |
| Phase 27 | Minimal Console Lines & Stretched Button Fix | Complete | Added `horizontal-stretch: 0;` to button wrapper layouts (fixes stretched `Popup`/`Split`/`Attach CDP`/`Copy`/`Clear`/`Attach`), added minimal `ConsoleLineRow` + inline `> Evaluate JS...` prompt, hid Metric Strip on non-overview Split views, trimmed console filler text, and bumped to `0.16.4-beta`. |
| Phase 28 | Automatic Silent In-App Live Web Preview | Complete | Added silent headless system-browser preview capture (`--headless=new` + isolated temp profile + Windows `CREATE_NO_WINDOW`) triggered automatically on URL hit so real webpages render directly inside WeDebug without popping open an external window; kept optional `Open App Window` + CDP click-to-pick (`0.16.5-beta`). |
| Phase 29 | macOS Color System & Centralized Style Tokens | Complete | Upgraded native Slint (`Theme.*`) and simulator (`--wd-*` CSS variables) to cohesive macOS Sonoma/Sequoia light/dark palettes, centralized shadow/radius/motion/tooltip tokens, eliminated hardcoded hex/radius/shadow literals in reusable components and views, refined `ActionButton` and `SegmentButton` hairlines, and bumped to `0.16.6-beta`. |
| Phase 30 | Clean Home Page & Deduplicated Recent URLs | Complete | Hid Floating Bottom Dock, Sidebar, and `Remote Mobile` tool button on the Home screen, upgraded **Recent URLs** with canonical URL deduplication (ignoring `www.`, trailing `/`, default ports, `#hash`), update-in-place relative timestamps, and persistent native `recent-urls.cfg` storage (`0.16.7-beta`). |
| Phase 31 | Stuck Window Drag & Input Freeze Fix | Complete | Deferred Win32 `WM_NCLBUTTONDOWN` drag/resize and `WM_EXITSIZEMOVE` pointer resets outside Slint's `pointer-event` / `WndProc` stack via `schedule_nc_action()` (clears `mouse_grabber` before `ReleaseCapture()` + `IN_NC_ACTION` RAII guard + `SM_SWAPBUTTON`), and introduced reusable `WindowDragArea` with a `3px` drag threshold (`0.16.8-beta`). |
| Phase 32 | Reliable In-App Live Web Preview Fix | Complete | Defaulted every URL hit directly to browser-like `Web Preview` (`"web"`) mode, moved status caption into the preview header bar, fixed 7 silent Windows headless screenshot bugs (`Stdio::null()`, removed `--virtual-time-budget` / `--disable-background-networking`, added `--timeout=10000`, `--headless=new`→`--headless` fallback across all installed browsers, isolated per-attempt profiles, and `is_complete_png()` polling), and bumped to `0.16.9-beta`. |
| Phase 33 | Professional Flat Tool UI & Rendering Fixes | Complete | Removed duplicate headings/subtitles and nested box-soup across all 14 native tools (`ToolSubbar`, hover-only Copy rows, flattened Error/Metric/Console) and simulator (`.wd-in-panel` compact header collapse), hid irrelevant Home toolbar controls (`Port/Attach CDP`, `Pick/Split/Popup`, disabled `Download`), fixed Popup header URL elision and `58px` minimized dock width, removed DOM Map duplicate buttons, made Remote setup commands collapsible, deduplicated 28 Sidebar/Dock handlers into `select-tool()`, and bumped to `0.16.10-beta`. |
| Phase 34 | Embedded Windows WebView2 & Auto CDP DevTools | Complete | Embedded free built-in Microsoft Edge WebView2 (`wry = "0.51"`, Windows-only, 0 MB bundled engine) directly inside the Slint preview pane (`webview2_host.rs` + `webview_sync`), auto-attached pure-Rust loopback CDP (`127.0.0.1:0`) on page load for real `Elements`/`Console`/`Network`/`Cookies`/`Storage`/JS eval/Pick inside our custom Slint UI, added smart airspace visibility handling for Popup Modals/Dock/menus + `WM_SIZE` resize sync + headless fallback, and bumped to `0.17.0-beta`. |
| Phase 35 | WebView2 Windows Build Fix | Complete | Imported `slint::ComponentHandle` in `webview2_host.rs`, switched `WebViewBuilder::new_with_web_context` to `WebViewBuilder::with_web_context` for `wry 0.51.2`, fixed `unused_assignments` warning on `last_err` in `cdp.rs`, and bumped to `0.17.1-beta`. |

## Version-by-Version Change Log

> Full detailed changelog lives in [`CHANGELOG.md`](./CHANGELOG.md). Every future version update must update both `beta-version.md` and `CHANGELOG.md`.

### `0.17.1-beta` (Current — Bug Fix)
- **Fixed:** Imported `slint::ComponentHandle` and replaced `WebViewBuilder::new_with_web_context` with `WebViewBuilder::with_web_context` in `wedebug-native/src/core/webview2_host.rs` (`wry 0.51.2`).
- **Fixed:** Cleared `unused_assignments` warning on `last_err` in `wedebug-native/src/core/cdp.rs` by preserving `try_wait` errors via `wait_err`.
- **Changed:** Bumped all version strings and EXE filenames to `0.17.1`.

### `0.17.0-beta` (New Feature)
- **Added:** Embedded Windows Microsoft Edge WebView2 (`wry = "0.51"`, zero bundled engine) directly inside the Slint preview viewport (`Web Preview` and `Split View` left pane) with live scrolling, clicking, forms, and media.
- **Added:** Automatic loopback-only CDP attachment (`127.0.0.1:0`) on page load so real `Elements`, `Console`, `Network`, `Cookies`, `Storage`, JS evaluation, and element picking run directly inside WeDebug's custom Slint UI without manual port setup.
- **Added:** Smart HWND airspace hiding behind Popup Modals/Settings/Reload menus (with background screenshot capture), `WM_SIZE` / Dock / Sidebar bounds sync, and automatic fallback to silent headless preview if WebView2 Runtime is missing; bumped to `0.17.0`.

### `0.16.10-beta` (UI Polish & Bug Fix)
- **Changed:** Removed redundant duplicate tool titles, wordy subtitles, and nested borders across all 14 native tools (`ToolSubbar`, hover-only Copy actions, flat Error/Metric/Console strips) and across all simulator modules (`.wd-in-panel` compact action bar collapse).
- **Changed:** Hid `Port | Attach CDP`, `Pick | Split | Popup`, and disabled `Download` on the Home view until a website is loaded; removed duplicate `Pick` from simulator Popup header and duplicate buttons from `DOM Map`; collapsed Remote `Setup commands` by default.
- **Fixed:** Popup Modal header URL elision, minimized dock width (`58px`), Split header `Popup` button style parity, and bumped all version strings and EXE filenames to `0.16.10`.

### `0.16.9-beta` (Critical Bug Fix)
- **Fixed:** URL hits previously forced `DOM Map` (`"dom"`) when CDP was not attached, and `capture_headless_screenshot()` silently failed or hung on Windows GUI builds.
- **Fixed:** Headless capture now detaches stdio (`Stdio::null()`), removes hanging `--virtual-time-budget` / `--disable-background-networking`, adds `--timeout=10000`, tries `--headless=new` and `--headless` across Edge/Chrome/Brave without breaking early, and polls for a complete PNG before killing lingering helpers.
- **Changed:** Promoted **`Web Preview`** as the primary left preview tab, moved preview caption into the header bar clear of the Floating Bottom Dock, and bumped all version strings and EXE filenames to `0.16.9`.

### `0.16.8-beta` (Critical Bug Fix)
- **Fixed:** Re-entrant Win32 `WM_NCLBUTTONDOWN` / `try_dispatch_event(PointerReleased)` bug that left Slint's `mouse_grabber` stuck on the titlebar drag area, making clicks anywhere on buttons or the URL input drag the window instead.
- **Added:** Deferred `native_frame::schedule_nc_action()` (clears Slint pointer grab before `ReleaseCapture()`, RAII `IN_NC_ACTION` guard, `SM_SWAPBUTTON` support, deferred `WM_EXITSIZEMOVE` reset) and reusable `WindowDragArea` component (`3px` drag threshold).
- **Changed:** Bumped all version strings and EXE filenames to `0.16.8`.

### `0.16.7-beta` (UX Fix / Persistence)
- **Changed:** Hid the Floating Bottom Dock, Sidebar, and Home `Remote Mobile` button on the start/home page (`is-home-view` / `showStartView`) so the Home page displays zero tools.
- **Added:** Canonical URL deduplication, update-in-place relative timestamps (`Just now`, `2m ago`), legacy duplicate cleanup on load, and native disk persistence (`recent-urls.cfg`) for **Recent URLs** at the bottom of the Home page (limit `8`).
- **Changed:** Bumped all version strings and EXE filenames to `0.16.7`.

### `0.16.6-beta` (Design System / UI Polish)
- **Changed:** Upgraded light and dark palettes to authentic macOS Sonoma/Sequoia system neutrals, borders, and semantic colors in both `wedebug-native/ui/styles/global.slint` (`Theme.*`) and `src/styles/global.css` (`--wd-*` CSS variables).
- **Changed:** Added centralized tokens for tooltip text, dock/popup/popover shadows, corner radii, and motion durations, and replaced all remaining hardcoded hex colors, radii, shadow literals, and durations across reusable components and `main.slint`.
- **Changed:** Added crisp macOS hairline hover borders on raised `ActionButton` controls and `1px` borders on active `SegmentButton` items; bumped all version strings and EXE filenames to `0.16.6`.

### `0.16.5-beta` (Feature / UX Fix)
- **Added:** Silent background `--headless=new` system browser capture (`capture_headless_screenshot`) so hitting a URL renders the real webpage right inside WeDebug's **Live Screen** with no extra browser window and 0 MB bundled engine.
- **Changed:** Clicking **Live Screen** automatically triggers rendering if empty; updated Live Screen loading/empty copy with `Render Live Screen` primary and optional `Open App Window` secondary.
- **Changed:** Bumped all version strings and EXE filenames to `0.16.5`.

### `0.16.4-beta` (Bug Fix / UI Polish)
- **Fixed:** Stretched `ActionButton` controls across Split View header (`Popup`), Popup header (`Split`), toolbar `Attach CDP`, Elements `Copy`/`Clear`, and Remote `Attach` by adding `horizontal-stretch: 0;` (and `alignment: end;`) on wrapper layouts.
- **Changed:** Redesigned Console lines with minimal `ConsoleLineRow` (native) and matching simulator rows — compact monospace lines, `1px` hairlines, subtle error/warn tint only, hover-only copy icon, integrated `> Evaluate JS...` prompt, zero extra badges or verbose helper text.
- **Changed:** Scoped summary Metric Strip to `Overview` in both Split View and Popup Modal.
- **Changed:** Bumped all version strings and EXE filenames to `0.16.4`.

### `0.16.3-beta` (Bug Fix / Build Stability)
- **Fixed:** Slint compile error `Cannot specify both 'width' and 'min-width'` at `wedebug-native/ui/main.slint:1573` by removing redundant `width: 56px;` on the Popup header `Split` `ActionButton`.
- **Fixed:** Potential same-thread `MutexGuard` deadlock in `wedebug-native/src/main.rs` by explicitly dropping `guard` before calling `ui.invoke_capture_preview()`.
- **Verified:** Exhaustive static audit across all `.slint` and `.rs` files (zero size-property conflicts, duplicate properties, unknown tokens/callbacks/struct fields, or delimiter mismatches).
- **Changed:** Bumped all version strings and EXE filenames to `0.16.3`.

### `0.16.2-beta` (UX Fix / Preview Workflow Polish)
- **Added:** Instant browser-like **Page Preview** on URL submit in `wedebug-native/` (auto-switches to **Live Screen** and captures screenshot when CDP is already attached).
- **Changed:** Full-bleed edge-to-edge Preview window in both native and simulator (tablet/mobile keep responsive device frames), floated bar hovering cleanly inside the bottom of the preview, and redundant bottom readout bar hidden when the floated bar is visible.
- **Changed:** Relative Popup Modal opens centered right above the floated bar with `· <final-url>` subtitle, resets offset on fresh open from any dock icon, enforces `topClearance = 46px` in simulator, and scopes the Metric Strip to `Overview` inside the popup so every other tool opens straight to its data.
- **Changed:** Bumped all version strings and EXE filenames to `0.16.2`.

### `0.16.1-beta` (Bug Fix / UI Polish)
- **Fixed:** Stretched full-width `ActionButton`s across the Preview toolbar (`Web Preview`, `App Win`), Preview empty state (`Switch to Interactive DOM Map`), and Popup modal header (`Split`).
- **Fixed:** Relative Popup Modal overlapping the Preview toolbar on shorter screens by adding `popup-top-clearance: 48px`, centering cleanly between toolbar and dock (`max 860×500px`), and resetting modal offset on fresh open.
- **Fixed:** Oversized Console/Diagnostic row layout by adding `vertical-stretch: 0;` on reusable rows and `alignment: start;` across `ScrollView` and all module panels, keeping rows crisp, flat, and compact.
- **Fixed:** Vertically centered `9222` in the toolbar `Port | 9222 | Attach CDP` pill, tightened the Metric strip (`52px`), polished the Preview empty state card, updated exact Dock width (`542px`), and reset stale legacy dock offsets once via `prefs_version=2`.
- **Changed:** Bumped all version strings and EXE filenames to `0.16.1`.

### `0.16.0-beta` (New Feature / UX & Typography Polish)
- **Added:** Modern font hierarchy binding **`Inter`** (UI/Display with macOS optical features), **`JetBrains Mono`** (URLs, selectors, logs, metrics), and **`Consolas`** (code blocks, CDP ports, JS eval) across both simulator and `wedebug-native/`.
- **Added:** Universal text selection and one-click **Copy** / **Copy All** across all remaining simulator modules (`Overview`, `Assets & Links`, `Performance`, `React Toolkit`, `Redux Toolkit`, `Lightroom Tools`, `Server & API`, `Remote`, `Theme & Roadmap`) plus a **Copy** button on the native **Selected Element** banner.
- **Added:** **Hard Reload** (bypass cache) on the Refresh button via **press-and-hold (`480ms`)** or **right-click** macOS menu (`Reload` / `Hard Reload · No cache`) in both simulator (`server.ts` + `BrowserChrome.tsx`) and native Rust+Slint (`inspector.rs` + `main.slint` + `main.rs`).
- **Changed:** Replaced the inline URL bar `Inspect` text button with a compact primary blue **Arrow** button (`28×24px`), refined professional naming across panels, and bumped all version strings and EXE filenames to `0.16.0`.

### `0.15.0-beta` (New Feature / Bug Fix / UX Polish)
- **Redesigned:** Clean, clutter-free **Console** (`All | Errors | Warnings | Info | Logs` tabs with counts, `3px` severity stripes, `Copy all`, collapsed **Live CDP** toggle) and removed raw protocol jargon/backticks across all tools.
- **Added:** Reusable `CopyButton` + `.wd-selectable` text selection across simulator tools and zero-crate Win32 UTF-16 clipboard copy + `copy-text` / `copy-console` + row Copy buttons and `3px` stripes in `wedebug-native/`.
- **Changed:** Standardized Floating Bottom Dock to compact **`40px`** height (`30×30px` buttons, `15px` icons, `1×18px` dividers, `12px` bottom offset, `64px` clearance).
- **Fixed:** Smooth, bug-free window resizing via thread-safe Win32 `WndProc` subclass (`WM_GETMINMAXINFO` `720×520` min + taskbar-safe maximize, `WM_NCHITTEST` 8-direction `6px` border resize, `WM_SIZE` snap sync, `WM_EXITSIZEMOVE` pointer reset, installed after `window.show()`), synchronous drag/resize start, and `positionRef`-stabilized simulator `ResizeObserver`.
- **Changed:** Bumped all version strings and EXE filenames to `0.15.0`.

### `0.14.0-beta` (New Feature / UX Upgrade)
- **Added:** **Preview-First Workspace** across both native Rust+Slint and the web simulator — loading any website URL immediately displays its full-viewport Preview with the Floating Bottom Dock (or Sidebar) ready underneath.
- **Added:** Polished **Relative Tool Popup Modal** (`FloatingDevTools.tsx` & unified inspector container in `wedebug-native/ui/main.slint`) anchored above the dock with draggable header (double-click reset), corner resize handle (simulator), collapse/expand, `Escape` / `×` close, and instant **Split View** docking (`Pick | Split | Popup`).
- **Changed:** Bumped all version strings and EXE filenames to `0.14.0`.

### `0.13.0-beta` (New Feature)
- **Added:** Draggable, minimizable **Floating Bottom Dock** mode (default) in both native Rust+Slint (`wedebug-native/ui/main.slint`, `ui/components/reusable.slint`) and the web simulator (`src/components/layout/FloatingDock.tsx`), with `6`-dot `ri-draggable` grip, double-click reset, `8px` clamping, arrow-key movement in simulator, grouped `1×24` hairline dividers, `#0a84ff` active icon tint, and `#111113` tooltips `50px` above the bottom.
- **Added:** Toolbar **Settings** gear (`ri-settings-3-line`) popover to switch live between **Bottom Dock** and **Sidebar** layouts, toggle **Dark / Light** mode, and **Reset dock position**; consolidated shared `NAV_GROUPS` registry in `src/registry/navGroups.ts`.
- **Changed:** Extended local preference persistence (`UiPrefs` in `wedebug-native/src/main.rs` and `localStorage` in `src/App.tsx`) to remember `nav_mode`, `dock_minimized`, and dock offsets, and bumped all version strings and EXE filenames to `0.13.0`.

### `0.12.0-beta` (UI Redesign / New Feature)
- **Changed:** Implemented the full flat, `1px`-hairline, macOS-inspired Dark/Light design system (`#0066d6` primary, `#0a84ff` accent, `#c42b1c` close hover) across both `wedebug-native/` and the web simulator.
- **Added:** Replaced horizontal module tabs with a collapsible `220px` sidebar (`Inspect`, `Analyze`, `Toolkits`, `Connect`) using outline Remix Icons, added inline `Inspect`, `Port | Attach CDP`, and segmented `Pick | Split | Float` controls in the `44px` toolbar, centered the `72×72` Welcome screen, and persisted theme + sidebar state locally (`ui-prefs.cfg` in native, `localStorage` in simulator).
- **Changed:** Bumped all version strings and EXE filenames to `0.12.0`.

### `0.11.3-beta` (Critical Bug Fix)
- **Fixed:** Moved the `24px` status bar out of the content viewport `Rectangle` into the outer `VerticalLayout` (`vertical-stretch: 0`) and added `clip: true` on the viewport so it docks cleanly at the bottom edge instead of cutting across the WeDebug start screen.
- **Fixed:** Fixed frozen tabs, buttons, and clicks caused by `SendMessageW(WM_NCLBUTTONDOWN)` swallowing `WM_LBUTTONUP` inside Slint's `pointer-event` handler — deferred drag/resize via `invoke_from_event_loop`, added `GetAsyncKeyState(VK_LBUTTON)` + `GetCursorPos` `lparam`, and dispatched `PointerReleased` + `PointerExited` immediately after the modal loop ends.
- **Fixed:** Upgraded `Minimize`, `Maximize/Restore`, and `Close` to direct Win32 `ShowWindow`/`IsZoomed`/`PostMessageW(WM_CLOSE)` + `quit_event_loop()`, cleared `n`/`ne` resize-grip overlap over the caption buttons, and set explicit `100% × 100%` bounds on `WindowControlButton`'s `TouchArea`.
- **Changed:** Bumped all version strings and EXE filenames to `0.11.3`.

### `0.11.2-beta` (Bug Fix)
- **Fixed:** Resolved both Rust `E0382` move errors in `wedebug-native/src/main.rs` by cloning `browser_state` before moving into `window.on_attach_cdp` and `window.on_attach_cdp_target`.
- **Fixed:** Cleared all Slint 1.19 `is-compact` layout binding-loop warnings in `wedebug-native/ui/main.slint` by pinning explicit `x`/`y`/`width`/`height` on the root wrapper, titlebar brand layout (with responsive width), navbar layout, and viewport layout.
- **Changed:** Bumped all version strings and EXE filenames to `0.11.2`.

### `0.11.1-beta` (Optimization & UI Polish)
- **Changed:** Removed unused `chrono` crate from `wedebug-native/Cargo.toml` and enabled `panic = "abort"` in `[profile.release]` (alongside `opt-level = "z"`, `lto = true`, `codegen-units = 1`, `strip = true`) to produce a smaller, leaner Windows `.exe`. Removed unused `lucide-react` dependency from `package.json`.
- **Polished:** Added seamless top-rounded active `BrowserTab` (`32px`), smooth `100ms` hover/press transitions on reusable controls, centralized `Theme.statusbar-height: 24px`, and a minimal `24px` bottom status bar (mode, host/URL, status/TTFB/DOM nodes, version) in both `wedebug-native/` and the simulator; adjusted Split Screen overlay height and toast offset.
- **Changed:** Bumped all version strings and EXE filenames to `0.11.1`.

### `0.11.0-beta` (New Feature & Bug Fix)
- **Fixed:** Resolved Slint 1.9 Cargo build error (`unstable-winit-030` removed → switched to stable `raw-window-handle-06` + direct Win32 `ReleaseCapture`/`SendMessageW` drag & 8-edge resize); fixed flat/empty `Elements` nesting & missing `id`/`class`/text preview; fixed CDP `storage_expr` `SecurityError` aborting `IndexedDB`/`Cache`/SW scans; tracked `active_cdp_ws_url` so eval/pick/preview always target the attached tab; added `Network.getCookies` URL fallback; improved static `Storage` key extraction and `Console` error/script counts.
- **Added:** Native **`Preview`** button + **`Web Preview` | `DOM Map`** Split tabs with live CDP `Page.captureScreenshot` rendering (click preview to pick real element via `DOM.getNodeForLocation`) and **`Open App Window`** (system Edge/Chrome/Brave `--app=<url>`, 0 MB bundled engine). Simulator upgraded with full safe `previewHtml` (`<base href>` injected, scripts stripped), **`Live Site`** iframe with `X-Frame-Options`/CSP detection, **`DOM Map`**, and **`Open`** link.
- **Changed:** Bumped all version strings and EXE filenames to `0.11.0`.

### `0.10.1-beta` (Bug Fix & UI Polish)
- **Fixed:** Pinned `Minimize`/`Maximize`/`Close` caption buttons flush to the far right of the native titlebar, enabled silky-smooth native OS `drag_window()` and 8-direction `drag_resize_window()` via Slint `unstable-winit-030`, expanded the crushed URL omnibox across the full toolbar, moved `Pick`/`Split`/`Float` into a compact right-aligned group on the DevTools tab strip, moved `9222`/`Attach CDP` into the `Console` header, centered button/diagnostic icons vertically, improved disabled `Inspect` button contrast, polished Start Screen buttons, and shortened verbose tab labels (`Assets`, `React`, `Redux`, `Lightroom`, `Server`).
- **Changed:** Bumped all version strings and EXE filenames to `0.10.1`.

### `0.10.0-beta` (New Feature)
- **Added:** `Standard`, `Split Screen`, and `Floating Mode` inspect layouts in both `wedebug-native/` and the simulator, with resizable split divider, draggable/collapsible (and corner-resizable in simulator) Floating DevTools window, interactive zero-JS click-to-select DOM preview (`Alt+I`, Desktop/Tablet/Mobile viewports, plus `sandbox=""` HTML preview), bi-directional `Elements` Node Inspector sync, shared `src/core/domSelector.ts` utility, and real native **`Pick (CDP)`** via `Overlay.setInspectMode` + `DOM.describeNode`.
- **Changed:** Bumped all version strings and EXE filenames to `0.10.0`.

### `0.9.0-beta` (New Feature)
- **Added:** Dedicated `Remote` tab (no URL inspection required) in both `wedebug-native/` and the simulator for remote mobile debugging over free loopback CDP (Android WebView apps, Android Chrome, iOS Safari/WKWebView via `ios-webkit-debug-proxy`, and desktop browsers). Added native `list_targets(port)`, `attach_target_by_ws(...)`, and no-shell `check_adb_devices()` (`adb devices -l`) with `Scan Targets`, `Check ADB (USB)`, `Quick Attach`, and per-row target `Attach`, plus interactive simulator setup commands, Start Screen `Remote Mobile Debug` shortcut, and DevTools tab tooltips.
- **Changed:** Bumped all version strings and EXE filenames to `0.9.0`.

### `0.8.0-beta` (New Feature)
- **Added:** Custom frameless titlebar in `wedebug-native/` (`no-frame: true`, crisp 1px outer frame border when restored, draggable brand/empty strip, double-click maximize/restore, reusable `WindowControlButton` for Minimize/Maximize-Restore/Close with `#c42b1c` red hover), pure Slint `Window` API handlers in `src/main.rs`, and matching caption controls + fullscreen toggle in simulator `BrowserChrome.tsx`.
- **Changed:** Added `minimize`/`maximize`/`restore` icons to both icon registries and bumped all version strings and EXE filenames to `0.8.0`.

### `0.7.0-beta` (New Feature)
- **Added:** Interactive Elements Node Inspector + CSS selector/HTML copy + depth filter + cross-tab search; Console search/clear/copy, configurable Edge/Chrome/Brave CDP launch builder, native `Log.entryAdded` (CORS/CSP/network errors), stack trace lines, custom CDP port input, `Detach`, and live JS Evaluate bar; Network scope/kind filters, Request Inspector drawer, Copy URL/cURL, live `/api/probe`, JSON export, native HTTP method/size/`Network.loadingFailed`; Cookie filter/search, Security Audit drawer, hardened `Set-Cookie` recommendation, redacted JSON export, native cookie size/lifetime; Storage multi-tab UI (`Overview`, `Referenced Keys`, `PWA & Cache`, `App Local Storage` manager) and native `IndexedDB`, `Cache Storage`, Service Workers, key byte sizes, and `Storage.getUsageAndQuota`.
- **Changed:** Bumped all version strings and EXE filenames to `0.7.0`.

### `0.6.0-beta` (New Feature)
- **Added:** 5 unified DevTools tabs (`Elements`, `Console`, `Network`, `Cookies`, `Storage`) in both `wedebug-native/` (Rust + Slint) and the simulator, plus pure-Rust loopback CDP Attach (`wedebug-native/src/core/cdp.rs`, `tokio-tungstenite`) connecting to the user's existing Edge/Chrome/WebView2 `--remote-debugging-port=9222` with **0 MB bundled browser engine**. Cookie values and storage values are redacted/omitted for privacy.
- **Changed:** Upgraded flat `Headers` and `DOM` tabs into `Network` and `Elements` (removing duplicate simulator `HeadersModule.tsx` & `DomModule.tsx`), updated metric strip jump targets, and bumped all version strings and EXE filenames to `0.6.0`.

### `0.5.0-beta` (New Feature)
- **Added:** Inline `Inspect` button and 1-click clear-URL (`×`) button in the omnibox, 2px browser loading progress bar, clickable summary metric tiles (`Status`→Headers, `TTFB`→Performance, `Transfer`→Assets, `DOM Nodes`→DOM, `Findings`→Diagnostics) with semantic ok/warn/error tones, `Retry` action on errors, `Recent inspections` history with `Clear` button, `Ctrl+K`/`Cmd+K` address bar focus shortcut (simulator), and export confirmation toast.
- **Changed:** Reordered DevTools tabs into debugger-first sequence (`Overview`, `Diagnostics`, `Headers`, `DOM`, `Assets`, `Performance`, `React`, `Redux`, `Lightroom`, `Server`) in both `wedebug-native/` and the simulator; highlighted `Diagnostics` tab count when issues exist. Bumped all version strings and EXE filenames to `0.5.0`.

### `0.4.1-beta` (Cleanup / Fix)
- **Removed:** Bookmarks bar, omnibox bookmark star toggle, `bookmarks` state / `localStorage` persistence, `BookmarkButton` / `BookmarkItem` / `BookmarkEntry`, unused `star` / `star-fill` / `bookmark` icons, unused `--wd-bookmarks-height` / `bookmarks-height` theme tokens, and consumer-browser shortcut tiles from the New Tab screen in both `wedebug-native/` (Rust + Slint) and the simulator.
- **Changed:** Kept strictly debugger-essential browser chrome: multi-tab bar (`+`, switch, close), Back/Forward/Reload history, rounded URL omnibox with HTTPS lock/globe indicator & response status/TTFB, Light/Dark theme toggle, Export JSON, horizontal DevTools tabs, and a minimal start screen. Bumped all version strings and EXE filenames to `0.4.1`.

### `0.4.0-beta` (New Feature)
- **Added:** Multi-tab browser UI (`+` new tab, switch, close), Back/Forward/Reload history navigation, rounded omnibox with HTTPS lock/globe icon and bookmark star, bookmarks bar, horizontal DevTools tabs, New Tab start page, and browser Remix Icons in both `wedebug-native/` (Rust + Slint) and the simulator.
- **Changed:** Replaced `TopBar` + `Sidebar` with reusable `BrowserChrome` + `DevToolsTabs` (and matching Slint components `BrowserTab`, `BrowserIconButton`, `BookmarkButton`, `DevToolTab`); bumped all version strings and EXE filenames to `0.4.0`.
- **Fixed:** Clipped long URLs inside the Slint omnibox container, centered the tab close circle vertically, and removed invalid `padding-right` on Slint `Text`.

### `0.3.0-beta` (New Feature / Fix)
- **Added:** Custom robot SVG app icon (external + internal), CI `.ico` conversion + embedding via `winresource` and Inno Setup, and always-unique GitHub Release tags (`v<version>` or `v<version>-b<run_number>`).
- **Changed:** Switched simulator to Remix Icon and refined dark/light theme to a minimal flat neutral workbench.
- **Fixed:** Kept Light/Dark theme toggle always visible on all widths; fixed `release.yml` triggers/flags and Slint `Image` vertical centering.

### `0.2.0-beta` (New Feature)
- **Added:** React Toolkit, Redux Toolkit & State Inspector, Lightroom Tools & Media Audit, Server & Runtime Debugger with `/api/probe`, Inno Setup 6 installer script, and direct GitHub Release publishing (Setup + Portable EXE, no workflow artifacts).

### `0.1.0-alpha` (Initial Release)
- **Added:** Modular Rust + Slint main project (`wedebug-native/`), matching React simulator, `ModuleRegistry`, centralized theme variables, SSRF-safe inspector backend, core modules (Overview, Headers, DOM, Assets, Diagnostics, Performance), JSON export, and initial release CI. See [`alpha-version.md`](./alpha-version.md).
