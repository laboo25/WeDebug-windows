# WeDebug Changelog

All version updates are tracked here using the **`major-update.new-feature.fix-bug`** convention.
Every project update must add or update its corresponding entry in this file and in `beta-version.md`.

---

## `0.17.1-beta` — WebView2 Windows Build Fix (`E0599` & Warning Cleanup)
**Type:** Bug Fix  
**Release Files:** `WeDebug-v0.17.1-setup-x64.exe` · `WeDebug-v0.17.1-portable-x64.exe`

### Fixed
- **Imported `slint::ComponentHandle` in `wedebug-native/src/core/webview2_host.rs`**: Resolved `E0599: no method named window found for reference &MainWindow`.
- **Updated `wry 0.51.2` Builder Call in `wedebug-native/src/core/webview2_host.rs`**: Replaced `WebViewBuilder::new_with_web_context(&mut web_context)` with `WebViewBuilder::with_web_context(&mut web_context)`.
- **Cleared `unused_assignments` Warning in `wedebug-native/src/core/cdp.rs`**: Preserved `try_wait` errors via `wait_err` instead of overwriting `last_err` unread.
- **Version Sync**: Bumped version **`0.17.1-beta`** across all active files and EXE filenames.

---

## `0.17.0-beta` — Embedded Windows WebView2 Live Browser & Auto CDP DevTools
**Type:** New Feature  
**Release Files:** `WeDebug-v0.17.0-setup-x64.exe` · `WeDebug-v0.17.0-portable-x64.exe`

### Added
- **Embedded Native Microsoft Edge WebView2 (`wedebug-native/src/core/webview2_host.rs`, `Cargo.toml`)**:
  - Uses Windows' free built-in WebView2 runtime via `wry = "0.51"` (`[target.'cfg(windows)'.dependencies]`, **0 MB bundled browser engine**) embedded directly inside the Slint preview pane (`build_as_child`).
  - Delivers real 60 FPS interactive browsing (scroll, click, hover, forms, animations, media) right inside WeDebug's window — in full-viewport `Web Preview` (stopping cleanly above the Floating Bottom Dock) and side-by-side in `Split View`.
- **Automatic Real `Elements`, `Console`, `Network`, `Cookies` & `Storage` in Custom UI (`wedebug-native/src/main.rs`, `app/state.rs`, `ui/main.slint`)**:
  - Allocates an automatic loopback-only CDP port (`127.0.0.1:0`) per session and attaches WeDebug's existing pure-Rust CDP client automatically on `PageLoadEvent::Finished` — zero manual `Attach CDP` click required, and zero conflict with external `Port 9222` debugging.
  - Routes `Eval JS`, `Pick Element`, and `Capture` directly to the embedded WebView2 target when active (`effective_cdp_port()`).
- **Clean Airspace Handling & Fallback**:
  - Automatically hides the WebView2 child HWND when a Relative Popup Modal, Settings popover, Hard Reload menu, `DOM Map`, or Home view is shown, keeping Slint overlays crisp on top (with background screenshot capture behind Popup Modals).
  - Syncs bounds/visibility on `WM_SIZE`, Sidebar/Dock toggles, tab switches, and reload actions. Falls back automatically to silent headless capture if WebView2 Runtime is unavailable on a machine.
- **Version Sync**: Bumped version **`0.17.0-beta`** across all active files and EXE filenames.

---

## `0.16.10-beta` — Professional Flat Tool UI, Clutter Removal & Rendering Fixes
**Type:** UI Polish & Bug Fix  
**Release Files:** `WeDebug-v0.16.10-setup-x64.exe` · `WeDebug-v0.16.10-portable-x64.exe`

### Changed & Fixed
- **Clean Flat Tool Panels Across All 14 Native Tools & Simulator (`wedebug-native/ui/`, `src/`)**:
  - Removed duplicate giant `SectionHeading` titles and wordy filler subtitles inside Popup Modal and Split View panels (the panel header already shows the active tool icon and name).
  - Added reusable Slint `ToolSubbar` (`36px` hairline bar with left monospace count/status and right-aligned actions), upgraded `KeyValueRow` and `DiagnosticRow` with hover-only Copy buttons, flattened the inspector surface, slimmed the Error Banner, and flattened the Overview Metric Strip.
  - Added `.wd-in-panel .wd-panel-header` rules in `src/styles/global.css` so all simulator modules collapse redundant titles into a sleek action bar automatically inside Popup Modal and Split View.
- **Proper Control Placement & Uncluttered Home View**:
  - Hid `Port | Attach CDP` on the Home screen when no website is open or CDP is inactive, hid `Pick | Split | Popup` until a page is loaded, and hid the disabled `Download` export icon on Home in both native and simulator.
  - Removed the duplicate `Pick` button from the simulator Popup Modal header (kept `Split`, `Collapse`, `Close`), matched `raised: true` styling on the native Split View header `Popup` button, and removed duplicate `Open Live Window` / `Capture Screen` buttons inside `DOM Map`.
  - Made the Remote `Setup commands` block collapsible (`show-remote-setup`, closed by default) and replaced 28 duplicated Sidebar/Dock click handlers with a centralized `select-tool(id)` function.
- **Fixed Rendering & Elision Bugs**:
  - Fixed Popup Modal header URL elision (removed `alignment: start;`, added `min-width: 0px;`, `horizontal-stretch: 0;` on title, `horizontal-stretch: 1; overflow: elide;` on URL).
  - Fixed minimized Floating Bottom Dock width to exact `58px` and flattened the Console prompt (`> Evaluate JS...`) with a contextual `Run` button only when input is non-empty.
- **Version Sync**: Bumped version **`0.16.10-beta`** across all active files and EXE filenames.

---

## `0.16.9-beta` — Reliable In-App Live Web Preview on URL Hit
**Type:** Critical Bug Fix  
**Release Files:** `WeDebug-v0.16.9-setup-x64.exe` · `WeDebug-v0.16.9-portable-x64.exe`

### Fixed
- **Defaulted URL Hits Directly to Browser-Like Web Preview (`wedebug-native/src/main.rs`, `ui/main.slint`)**:
  - Previously, `trigger_inspection` forced `preview_mode = "dom"` whenever CDP was not manually attached, hiding both the live browser preview and any headless capture error behind a text DOM outline.
  - Every successful URL hit now opens immediately in **`Web Preview`** (`"web"`) mode, with **`Web Preview`** promoted as the primary left tab and **`DOM Map`** as the secondary option.
  - Moved the compact preview status caption into the preview top header bar so it never hides behind the Floating Bottom Dock, and preserved `"web"` mode on Pick Mode toggle when CDP is attached.
- **Fixed Silent Headless Screenshot Failure on Windows (`wedebug-native/src/core/cdp.rs`)**:
  - Removed hanging `--virtual-time-budget=4500` and resource-blocking `--disable-background-networking` flags.
  - Added explicit `Stdio::null()` detachment (required in Windows `#![windows_subsystem = "windows"]` GUI builds), `--timeout=10000`, per-attempt isolated profiles, and `--headless=new` → `--headless` fallback across **all** installed browsers (`msedge.exe`, `chrome.exe`, `brave.exe`) without prematurely aborting on the first browser exit.
  - Added `is_complete_png()` polling (`\x89PNG\r\n\x1a\n` header + `IEND` chunk trailer) to return the rendered preview immediately once flushed — even when background helper processes stay alive.
- **Version Sync**: Bumped version **`0.16.9-beta`** across all active files and EXE filenames.

---

## `0.16.8-beta` — Fixed Stuck Window Drag & Unresponsive Clicks/Input
**Type:** Critical Bug Fix  
**Release Files:** `WeDebug-v0.16.8-setup-x64.exe` · `WeDebug-v0.16.8-portable-x64.exe`

### Fixed
- **Stuck Pointer Grab Causing Whole-Window Drag (`wedebug-native/src/main.rs`)**:
  - Calling `ReleaseCapture()`, `SendMessageW(WM_NCLBUTTONDOWN, ...)`, and `try_dispatch_event(PointerReleased)` **synchronously** inside Slint's `pointer-event(down)` callback (and inside `WM_EXITSIZEMOVE`) caused re-entrant input dispatch that left Slint's `mouse_grabber` stuck on the titlebar drag region — making clicks anywhere on buttons or the URL input drag the window instead.
  - Added `native_frame::schedule_nc_action()` deferred via `slint::invoke_from_event_loop()` with an `IN_NC_ACTION` RAII re-entrancy guard and swapped-button support (`SM_SWAPBUTTON`). It now cleanly releases Slint's `TouchArea` pointer grab **before** Win32 enters `WM_NCLBUTTONDOWN`, and defers `WM_EXITSIZEMOVE` pointer resets outside `WndProc`.
- **Reusable `WindowDragArea` With `3px` Drag Threshold (`wedebug-native/ui/components/reusable.slint`, `ui/main.slint`)**:
  - Replaced all 3 raw `pointer-event(down)` titlebar `TouchArea` blocks with a single reusable `WindowDragArea` component that only initiates window dragging after moving `> 3px` while pressed, preventing accidental drags on simple clicks and double-click maximize.
- **Version Sync**: Bumped version **`0.16.8-beta`** across all active files and EXE filenames.

---

## `0.16.7-beta` — Clean Home Page & Deduplicated Recent URLs
**Type:** UX Fix / Persistence  
**Release Files:** `WeDebug-v0.16.7-setup-x64.exe` · `WeDebug-v0.16.7-portable-x64.exe`

### Changed & Added
- **Clean Home Page Without Tools (`wedebug-native/ui/main.slint`, `src/App.tsx`)**:
  - Added `is-home-view` guard to hide the **Floating Bottom Dock**, **Sidebar**, and Home `Remote Mobile` tool button while on the start/home screen so only the brand header, sample URL links, and **Recent URLs** appear.
  - Tools automatically appear again once a website URL is loaded (or when opening a tool view).
- **Deduplicated, Updated & Persisted Recent URLs (`wedebug-native/src/app/state.rs`, `src/main.rs`, `ui/styles/global.slint`, `src/App.tsx`)**:
  - Added canonical URL key deduplication (ignoring `www.`, trailing slashes, default `:80`/`:443` ports, uppercase host, and `#hash` fragments) so revisiting a URL updates the existing entry and moves it to the top with a live relative timestamp (`Just now`, `2m ago`, etc.) instead of creating duplicates.
  - Migrated and deduplicated legacy entries automatically on load and added persistent native storage (`recent-urls.cfg`) alongside simulator `localStorage`.
  - Bumped limit to `8` recent URLs and updated the bottom Home section title to **Recent URLs**.
- **Version Sync**: Bumped version **`0.16.7-beta`** across all active files and EXE filenames.

---

## `0.16.6-beta` — macOS Style System Colors & Centralized Token Architecture
**Type:** Design System / UI Polish  
**Release Files:** `WeDebug-v0.16.6-setup-x64.exe` · `WeDebug-v0.16.6-portable-x64.exe`

### Changed & Polished
- **macOS Sonoma/Sequoia System Palette (`wedebug-native/ui/styles/global.slint`, `src/styles/global.css`)**:
  - Updated light and dark neutral surfaces, borders, text hierarchy, and semantic status colors (`status-ok`, `status-warn`, `status-error`, `danger`, `console-error-bg`, `console-warn-bg`) to cohesive macOS Sonoma/Sequoia system tones paired with high-contrast `#0066d6` primary / `#0a84ff` accent blues.
- **Full Centralized Style Tokens (`Theme.*` & `--wd-*`)**:
  - Added reusable color, shadow, radius, and motion tokens (`tooltip-text`, `shadow-dock`, `shadow-popup`, `shadow-popover`, `radius-tooltip`, `radius-popover`, `radius-popup`, `dock-radius`, `motion-fast`, `motion-normal`, and mirrored `--wd-*` CSS variables).
  - Replaced all remaining hardcoded hex colors, radii, shadow literals, and motion durations across `reusable.slint`, `main.slint`, and `global.css` with centralized variable tokens.
  - Added subtle macOS hairline hover borders on raised `ActionButton` controls and `1px` crisp borders on active `SegmentButton` items.
- **Version Sync**: Bumped version **`0.16.6-beta`** across all active files and EXE filenames.

---

## `0.16.5-beta` — Automatic Silent In-App Live Web Preview
**Type:** Feature / UX Fix  
**Release Files:** `WeDebug-v0.16.5-setup-x64.exe` · `WeDebug-v0.16.5-portable-x64.exe`

### Added & Fixed
- **Automatic Silent Live Screen Preview (`wedebug-native/src/core/cdp.rs`, `src/main.rs`)**:
  - Hitting any URL now automatically renders the real webpage right inside WeDebug's **Live Screen** in the background using the user's already-installed Edge/Chrome/Brave in `--headless=new` mode with an isolated temp profile and Windows `CREATE_NO_WINDOW` — **zero extra browser windows**, **zero CMD flashes**, and **0 MB bundled browser engine**.
  - When CDP is already attached, WeDebug continues capturing live interactive frames directly over loopback CDP (with click-to-pick element support).
  - Extracted shared `system_browser_candidates()`, `decode_png_preview()`, and `trigger_preview_capture()` helpers with stale-URL race protection and automatic temp-dir cleanup.
  - Clicking **Live Screen** when no preview image is loaded yet now automatically triggers rendering instead of showing an empty box.
- **Version Sync**: Bumped version **`0.16.5-beta`** across all active files and EXE filenames.

---

## `0.16.4-beta` — Minimal Modern Console Lines & Stretched Button Fix
**Type:** Bug Fix / UI Polish  
**Release Files:** `WeDebug-v0.16.4-setup-x64.exe` · `WeDebug-v0.16.4-portable-x64.exe`

### Fixed & Polished
- **Fixed Stretched Buttons Everywhere (`wedebug-native/ui/main.slint`)**: Added missing `horizontal-stretch: 0;` (and `alignment: end;`) on wrapper `VerticalLayout`/`HorizontalLayout` containers around `ActionButton` controls — including Split View header (`Popup`), Popup Modal header (`Split`), toolbar `Attach CDP`, Elements `Copy`/`Clear`, and Remote `Attach` — preventing Slint from distributing leftover space 50/50 and stretching buttons across headers.
- **Minimal Modern Console Lines (`wedebug-native/ui/components/reusable.slint`, `ui/styles/global.slint`, `ui/main.slint`, `src/modules/console.rs`, `src/modules/ConsoleModule.tsx`)**:
  - Added reusable `ConsoleLineRow` component with compact `1px` bottom hairlines, crisp `12px` semantic icons, monospace text, subtle tinted background **only** for real errors/warnings (`console-error-bg`/`console-warn-bg`), and hover-only copy icons (removed thick `3px` left bars, `STATIC-OK` badges, and verbose helper text).
  - Embedded the minimal `> Evaluate JS...` prompt directly at the bottom of the bordered console stream, and shortened native Console messages (`"No console errors or warnings."`).
  - Scoped the summary Metric Strip to `Overview` in **both** Split View and Popup Modal so `Console` (and other tools) open directly to their content without redundant cards.
- **Version Sync**: Bumped version **`0.16.4-beta`** across all active files and EXE filenames.

---

## `0.16.3-beta` — Slint Build Error & Deadlock Fix + Full Native Audit
**Type:** Bug Fix / Build Stability  
**Release Files:** `WeDebug-v0.16.3-setup-x64.exe` · `WeDebug-v0.16.3-portable-x64.exe`

### Fixed
- **Slint Build Error (`wedebug-native/ui/main.slint:1573`)**: Removed redundant `width: 56px;` on the Popup header `Split` `ActionButton`, which conflicted with the component's inherited `min-width: 56px;` in `ui/components/reusable.slint` (`error: Cannot specify both 'width' and 'min-width'`).
- **CDP Same-Thread Deadlock (`wedebug-native/src/main.rs`)**: Released `browser_state` `MutexGuard` (`drop(guard);`) before invoking `ui.invoke_capture_preview()` after a URL inspection finishes with CDP attached, preventing `on_capture_preview` from deadlocking on the same mutex.
- **Full Native Slint & Rust Audit**: Verified zero remaining size-property conflicts (direct or inherited across all 15 components), zero duplicate properties, zero unknown `Theme`/`RemixIcons`/`root.*`/custom-component/struct-field/Rust-API mismatches, zero callback arity mismatches, and balanced delimiters across all `.slint` and `.rs` files.
- **Version Sync**: Bumped version **`0.16.3-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, and `beta-version.md`.

---

## `0.16.2-beta` — Browser-Like Instant Preview, Floated Bar & Direct Tool Popup Modal
**Type:** UX Fix / Preview Workflow Polish  
**Release Files:** `WeDebug-v0.16.2-setup-x64.exe` · `WeDebug-v0.16.2-portable-x64.exe`

### Added & Changed
- **Instant Browser-Like Preview on URL Hit (`wedebug-native/src/main.rs`, `ui/main.slint`)**:
  - Hitting a URL now immediately displays a real preview instead of an empty placeholder box: if CDP is already attached it switches to **Live Screen** and auto-captures a fresh screenshot; otherwise it opens **Page Preview** showing the page title, final URL, HTTP status badge, TTFB/size/DOM metrics, quick `Open Live Window` & `Capture Screen` actions, and the full interactive clickable page structure.
  - Updated preview viewport to be full-bleed edge-to-edge in both **Page Preview** and **Live Screen**, with scroll clearance behind the floated bar (`76px`).
- **Floated Bar & Direct Relative Popup Modal (`wedebug-native/ui/main.slint`, `src/App.tsx`, `src/components/layout/FloatingDevTools.tsx`)**:
  - Clicking any tool icon on the floated bar inside the Preview window resets fresh modal offset to dead-center directly above the bar, displays the active tool title + `· <final-url>` subtitle in the modal header, and switches seamlessly when clicking other tools (or toggles closed on repeat click).
  - Scoped the summary Metric Strip inside the popup modal to **`Overview`** only (in both native Slint and simulator), so clicking **`Console`**, **`Elements`**, **`Network`**, **`Cookies`**, **`Diagnostics`**, etc. opens directly to that tool's data with maximum space.
- **Full-Bleed Browser Preview in Simulator (`src/components/layout/InspectPreviewPane.tsx`, `FloatingDevTools.tsx`)**:
  - Removed nested outer box borders/padding in fluid desktop mode (keeping device frame headers only for Tablet `768px` and Mobile `375px`), hid the redundant bottom readout bar when the floated bar is visible, widened the default popup modal (`820×460px`), and added `topClearance = 46px` so the popup never overlaps the preview toolbar.
- **Version Sync**: Bumped version **`0.16.2-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, and `beta-version.md`.

---

## `0.16.1-beta` — Full UI Layout Polish & Screenshot Alignment Fixes
**Type:** Bug Fix / UI Polish  
**Release Files:** `WeDebug-v0.16.1-setup-x64.exe` · `WeDebug-v0.16.1-portable-x64.exe`

### Fixed & Polished
- **Prevented Full-Width Stretched Buttons (`wedebug-native/ui/components/reusable.slint`, `ui/main.slint`)**:
  - Added explicit `horizontal-stretch: 0; vertical-stretch: 0;` and centered labels on `ActionButton`, fixing stretched **`Web Preview`**, **`App Win`**, **`Switch to Interactive DOM Map`**, and Popup header **`Split`** buttons.
  - Wrapped Preview toolbar buttons in vertically centered containers (`26px` height inside `38px` bar) with compact widths and a clean flexible spacer between left and right control groups.
- **Popup Modal Bounds & Toolbar Clearance (`wedebug-native/ui/main.slint`)**:
  - Added `popup-top-clearance: 48px` so the Relative Popup Modal **never overlaps** the Preview toolbar (`DOM Map`, `Refresh`, `App Win`, `Inspect`) on shorter screens like `1366×768` laptops.
  - Centered the Popup vertically and horizontally between the Preview toolbar and Floating Bottom Dock (`max 860×500px`), updated drag clamps to match, and reset modal offset cleanly when opened fresh via `Inspect` or `Popup`.
- **Compact Console & Diagnostic Rows (`wedebug-native/ui/components/reusable.slint`, `ui/main.slint`)**:
  - Added `vertical-stretch: 0;` on `DiagnosticRow`, `KeyValueRow`, `MetricTile`, and `SectionHeading`, plus `alignment: start;` on the `ScrollView` and all module panel layouts.
  - Replaced the oversized gray row stretch with crisp, flat, compact hairline rows (`3px` left severity stripe, top-aligned outline icon, stacked message + mono detail, right-aligned code badge + `24×24` Copy button).
- **Port Input Alignment, Metric Strip & Preview Card (`wedebug-native/ui/main.slint`, `ui/components/reusable.slint`)**:
  - Wrapped the `Port | 9222 | Attach CDP` input box in `VerticalLayout { alignment: center; }` with `JetBrains Mono` so `9222` aligns on the exact horizontal centerline with `"Port"` and `"Attach CDP"`.
  - Tightened `MetricTile` (`min-height: 44px`, compact padding) and outer Metric strip (`min-height: 52px`), added a subtle `44×44` outline icon badge and `520px` max-width subtitle on the Preview empty state card.
- **Centered Floating Dock (`wedebug-native/ui/main.slint`, `src/main.rs`)**:
  - Updated `dock-width` to exact pixel math (`542px`) and added `prefs_version=2` in `ui-prefs.cfg` so any skewed legacy dock offsets from earlier drags reset once to `(0, 0)` (dead-center bottom).
- **Version Sync**: Bumped version **`0.16.1-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, and `beta-version.md`.

---

## `0.16.0-beta` — Modern Typography, Universal Copy, Hard Reload & URL Arrow Button
**Type:** New Feature / UX & Typography Polish  
**Release Files:** `WeDebug-v0.16.0-setup-x64.exe` · `WeDebug-v0.16.0-portable-x64.exe`

### Added & Changed
- **Modern Typography System (`index.html`, `src/styles/global.css`, `src/components/ui/PanelHeader.tsx`, `CodeViewer.tsx`, `InspectPreviewPane.tsx`, `wedebug-native/ui/styles/global.slint`, `ui/main.slint`)**:
  - Replaced `Plus Jakarta Sans` with **`Inter`** (UI & Display with macOS optical features `"cv02", "cv03", "cv04", "cv11"` and tight display/heading tracking), paired with **`JetBrains Mono`** (URLs, headers, keys, selectors, logs, tabular metrics) and **`Consolas`** (code blocks, CDP port inputs, JS evaluation input, hex swatches).
  - Added semantic `--wd-font-display` / `--wd-font-code` CSS tokens & `.wd-display`, `.wd-heading`, `.wd-code` utility classes, mirrored by `Theme.font-display` and `Theme.font-code` in native Slint.
- **Universal Select & Copy Across All Tools (`OverviewModule`, `AssetsModule`, `PerformanceModule`, `ReactToolkitModule`, `ReduxToolkitModule`, `LightroomToolsModule`, `ServerDebugModule`, `RemoteDebugModule`, `ProjectModule`, `wedebug-native/ui/main.slint`)**:
  - Added `.wd-selectable` and one-click `CopyButton` / `Copy all` / `Copy URLs` / `Copy palette` / `Copy command` across every remaining tool module (removing duplicate clipboard state in `RemoteDebugModule`), and added a **Copy** button to the native **Selected Element** banner.
- **Hard Reload via Hold or Right-Click (`src/components/layout/BrowserChrome.tsx`, `src/App.tsx`, `server.ts`, `wedebug-native/ui/main.slint`, `src/main.rs`, `src/app/inspector.rs`)**:
  - Holding the Refresh button (`480ms`) triggers **Hard Reload** directly (`Cache-Control: no-cache, no-store, max-age=0` + `Pragma: no-cache`, clears cached native preview image, shows `"Hard reloaded (cache bypassed)"` feedback).
  - Right-clicking the Refresh button opens a crisp flat macOS-style menu with **Reload** (`Ctrl+R`) and **Hard Reload** (`No cache`).
- **Compact URL Bar Arrow Button (`src/components/layout/BrowserChrome.tsx`, `wedebug-native/ui/main.slint`)**:
  - Replaced the inline `"Inspect"` text button inside the address bar with a clean, compact **`28×24px` primary blue Arrow button** (`ri-arrow-right-line`, switching to `refresh` while loading) for a sharper macOS-inspired toolbar.
- **Professional Naming & Copy Cleanup (`ProjectModule.tsx`, `RemoteDebugModule.tsx`)**:
  - Updated `ProjectModule` heading to **Appearance & Release Info**, fixed stale `"alpha roadmap"` text to `"beta roadmap"`, and refined tool section labels for consistent engineering naming.
- **Version Sync**: Bumped version **`0.16.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.15.0-beta` — Clean Console & DevTools, Copy/Select, Compact Dock & Smooth Resize
**Type:** New Feature / Bug Fix / UX Polish  
**Release Files:** `WeDebug-v0.15.0-setup-x64.exe` · `WeDebug-v0.15.0-portable-x64.exe`

### Added & Changed
- **Clean Console & All DevTools (`src/modules/ConsoleModule.tsx`, `DiagnosticsModule.tsx`, `StorageModule.tsx`, `CookiesModule.tsx`, `NetworkModule.tsx`, `ElementsModule.tsx`, `RemoteDebugModule.tsx`, `wedebug-native/ui/main.slint`)**:
  - Redesigned **Console** with clean `All | Errors | Warnings | Info | Logs` tabs with counts, `3px` colored left severity stripes, outline Remix Icons, `Copy all` + `Clear/Restore`, and a collapsed-by-default **Live CDP** toggle.
  - Removed raw protocol jargon, literal backticks, and internal folder names across Console, Storage, Cookies, and Remote panels.
- **Reusable One-Click Copy & Text Selection (`src/components/ui/CopyButton.tsx`, `src/core/format.ts`, `src/styles/global.css`, `wedebug-native/ui/components/reusable.slint`, `wedebug-native/src/main.rs`)**:
  - Added single reusable `CopyButton` + `copyToClipboard` fallback and `.wd-selectable` text selection highlight across Console, Diagnostics, Elements, Network, Cookies, Storage, and CodeViewer.
  - Added zero-crate native Win32 UTF-16 clipboard copy (`CF_UNICODETEXT`), `copy-text` / `copy-console` callbacks, `Copy All` in native Console, hover-revealed copy buttons on `KeyValueRow` and `DiagnosticRow` (plus `3px` severity stripes), and transient status feedback in the bottom status bar.
- **Compact Standard Floating Dock (`src/components/layout/FloatingDock.tsx`, `FloatingDevTools.tsx`, `InspectPreviewPane.tsx`, `wedebug-native/ui/styles/global.slint`, `ui/components/reusable.slint`, `ui/main.slint`)**:
  - Standardized dock height to **`40px`** (`30×30px` buttons, `15px` icons, `18×30px` grip with `13px` icon, `1×18px` dividers inside `7px` wrappers, `11px` radius, `12px` bottom offset, `544px` expanded / `60px` minimized in native) and adjusted popup/preview bottom clearance to `64px`.
- **Smooth, Bug-Free Window Resizing (`wedebug-native/src/main.rs`, `wedebug-native/ui/main.slint`, `src/components/layout/FloatingDock.tsx`)**:
  - Installed a thread-safe zero-crate Win32 `WndProc` subclass after `window.show()` handling `WM_GETMINMAXINFO` (`720×520` logical min size + taskbar-safe monitor `rc_work` maximize bounds), `WM_NCHITTEST` (native 8-direction `6px` DPI-scaled border resize), `WM_SIZE` (syncs maximize state on Win+Arrow snap), `WM_EXITSIZEMOVE` (resets Slint pointer state), and `WM_NCDESTROY` cleanup.
  - Removed async event-loop hop from drag/resize start for frame-0 responsiveness, enlarged fallback non-Windows resize grips, and eliminated `ResizeObserver` churn in the simulator `FloatingDock` using `positionRef`.
- **Version Sync**: Bumped version **`0.15.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.14.0-beta` — Preview-First Workspace, Relative Tool Popup Modal & Split View
**Type:** New Feature / UX Architecture Upgrade  
**Release Files:** `WeDebug-v0.14.0-setup-x64.exe` · `WeDebug-v0.14.0-portable-x64.exe`

### Added & Changed
- **Preview-First Loading Flow (`src/App.tsx`, `src/components/layout/InspectPreviewPane.tsx`, `wedebug-native/ui/main.slint`, `wedebug-native/src/main.rs`)**: Entering a website URL now opens the full-viewport **Web Preview** immediately with the Floating Bottom Dock (or Sidebar) cleanly visible.
- **Relative Inspector Popup Modal (`src/components/layout/FloatingDevTools.tsx`, `wedebug-native/ui/main.slint`)**: Clicking **`Inspect`** on the loaded page, picking an element, or clicking any Dock/Sidebar tool opens that tool inside a polished, flat `14px`-radius **Relative Popup Modal** anchored above the dock (draggable header with double-click reset, corner resize handle in simulator, collapse/expand, `Escape` / `×` close back to unobstructed preview, and single unified inspector surface in native Slint with zero duplication).
- **One-Click Split View Switching (`src/components/layout/BrowserChrome.tsx`, `src/App.tsx`, `wedebug-native/ui/main.slint`)**: Renamed `Float` to **`Popup`** in the `Pick | Split | Popup` toolbar control, added a **`Split`** button right inside the popup modal header (and **`Popup`** / **`×`** in the Split panel header), and kept tool switching seamless in both modes.
- **Version Sync**: Bumped version **`0.14.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.13.0-beta` — Floating Bottom Dock Mode & Navigation Layout Settings
**Type:** New Feature  
**Release Files:** `WeDebug-v0.13.0-setup-x64.exe` · `WeDebug-v0.13.0-portable-x64.exe`

### Added & Changed
- **Floating Bottom Dock Mode (`src/components/layout/FloatingDock.tsx`, `wedebug-native/ui/main.slint`, `wedebug-native/ui/components/reusable.slint`)**: Added the draggable, minimizable Floating Bottom Dock as the default navigation layout across both native Rust+Slint and the web simulator. Features a `18px`-radius flat `side` bar with the UI's sole drop shadow (`0 10px 30px rgba(0,0,0,.25)`), `6`-dot Remix `ri-draggable` grip handle (drag clamped to `8px` inside viewport, double-click reset, arrow-key `16px` steps in simulator), `40×40` tool buttons grouped by `1×24` hairline dividers (`Inspect`, `Analyze`, `Toolkits`, `Connect`), `#0a84ff` active icon tint on `sel`, `#111113` hover/focus tooltips `50px` above the bottom, and minimize/expand toggle (shrinks to grip + active tool icon).
- **Shared Navigation Registry (`src/registry/navGroups.ts`)**: Consolidated tool grouping definitions (`NAV_GROUPS`, `SIMULATOR_NAV_GROUP`, `NavLayoutMode`) so `Sidebar` and `FloatingDock` never duplicate navigation metadata.
- **Settings Gear Popover & Layout Switcher (`src/components/layout/BrowserChrome.tsx`, `src/modules/ProjectModule.tsx`, `wedebug-native/ui/main.slint`)**: Added a Settings (`ri-settings-3-line`) popover in the toolbar to switch live between **Bottom Dock** and **Sidebar** layouts, toggle **Dark / Light** theme, and **Reset dock position** (also available inside Theme & Roadmap in the simulator).
- **Extended Preference Persistence (`src/App.tsx`, `wedebug-native/src/main.rs`)**: Persisted `nav_mode`, `dock_minimized`, `dock_offset_x`, and `dock_offset_y` alongside `dark_mode` and `sidebar_open` in `localStorage` (simulator) and `ui-prefs.cfg` (native `UiPrefs`, zero extra crates). Clamped dock offsets in both Slint drag math and Rust persistence.
- **Version Sync**: Bumped version **`0.13.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.12.0-beta` — Flat macOS-Inspired Redesign, Collapsible Sidebar & Remix Icons
**Type:** Major UI Redesign / New Feature  
**Release Files:** `WeDebug-v0.12.0-setup-x64.exe` · `WeDebug-v0.12.0-portable-x64.exe`

### Added & Changed
- **Flat 1px-Hairline Design System (`src/styles/global.css`, `wedebug-native/ui/styles/global.slint`)**: Replaced previous chrome tokens with the exact Dark/Light spec tokens (`bg`, `side`, `bar`, `text`, `muted`, `line`, `fill`, `raised`, `sel`), fixed `#0066d6` primary button, `#0a84ff` accent (sidebar icons & focus rings), `#c42b1c` close hover, zero shadows/gradients, and `6–8px` rounded `30px` controls.
- **Outline Remix Icons Everywhere (`wedebug-native/ui/styles/icons.slint`, `src/components/ui/Icon.tsx`)**: Upgraded all navigation, toolbar, and status icons to Apache-2.0 outline (`-line`) Remix Icons across both native Rust+Slint (39 vector paths including explicit `C`/`L` commands in `performance`) and the browser simulator.
- **Collapsible `220px` Sidebar (`src/components/layout/Sidebar.tsx`, `wedebug-native/ui/main.slint`)**: Replaced the cramped horizontal DevTools tab bar with a clean fixed `220px` collapsible sidebar containing the `48px` brand row and grouped navigation (`Inspect`, `Analyze`, `Toolkits`, `Connect`, plus `Simulator` items in the web simulator). Brand mark moves into the `40px` title row when the sidebar is collapsed.
- **Redesigned `40px` Title Row & `44px` Toolbar (`src/components/layout/BrowserChrome.tsx`, `wedebug-native/ui/main.slint`)**: Added sidebar toggle, rounded `200×28` tab chips, `+` button, flush Windows `46×40` Minimize/Maximize-Restore/Close controls, inline `Inspect` button inside the address field, `Port | Attach CDP` group (`tabular-nums`), segmented `Pick | Split | Float` control, and Theme + Download buttons.
- **Centered Spec Welcome Screen & Persisted Preferences (`src/App.tsx`, `wedebug-native/src/main.rs`)**: Redesigned the empty start view with a `72×72` logo, `28px` title, subtitle, `Remote Mobile` / `example.com` / `rust-lang.org` actions, and version footer while preserving all Split Web Preview, Floating Inspector, CDP, Remote Mobile, and Recent Inspections workflows. Persisted dark/light theme and sidebar state in `localStorage` (simulator) and `ui-prefs.cfg` (native, zero extra crates).
- **Version Sync**: Bumped version **`0.12.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.11.3-beta` — Fix Misplaced Status Bar, Stuck Input & Win32 Caption Controls
**Type:** Critical Bug Fix  
**Release Files:** `WeDebug-v0.11.3-setup-x64.exe` · `WeDebug-v0.11.3-portable-x64.exe`

### Fixed
- **Status Bar Cutting Across Middle of Window (`wedebug-native/ui/main.slint`)**: The `24px` bottom status bar (`Ready ... v0.11.x-beta`) was accidentally nested inside the main content viewport `Rectangle` instead of the outer `VerticalLayout`, causing Slint to vertically center it directly over the WeDebug start screen logo/text. Moved the closing brace above the status bar, set `vertical-stretch: 0;`, and added `clip: true;` on the content viewport `Rectangle` so it docks flush at the bottom edge with zero overflow.
- **Unresponsive Tabs, Buttons & Controls After Clicking/Dragging (`wedebug-native/src/main.rs`)**: Calling synchronous `SendMessageW(hwnd, WM_NCLBUTTONDOWN, ...)` directly inside Slint's `pointer-event` handler caused Windows' modal move/resize loop to swallow `WM_LBUTTONUP`, leaving Slint's internal pointer state stuck and freezing clicks on tabs, buttons, and inputs. Deferred `start_nc_action` via `slint::invoke_from_event_loop`, guarded it with `GetAsyncKeyState(VK_LBUTTON)`, passed real `GetCursorPos` coordinates as `lparam`, and immediately dispatched `WindowEvent::PointerReleased` + `WindowEvent::PointerExited` after the loop returns.
- **Reliable Windows Minimize, Maximize/Restore & Close (`wedebug-native/src/main.rs`, `ui/main.slint`, `ui/components/reusable.slint`)**:
  - Replaced Slint wrapper calls with direct Win32 `ShowWindow(SW_MINIMIZE / SW_MAXIMIZE / SW_RESTORE)`, `IsZoomed` state sync, and `PostMessageW(WM_CLOSE)` + `ui.hide()` + `slint::quit_event_loop()` inside `native_frame` (with cross-platform fallbacks).
  - Kept top/top-right resize grips (`n`, `ne`) clear of the `Minimize`/`Maximize`/`Close` buttons and pinned `WindowControlButton`'s `TouchArea` explicitly to `100% × 100%`.

### Changed
- Synced version **`0.11.3-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.11.2-beta` — Fix Rust `E0382` Move Errors & Slint 1.19 Binding Loops
**Type:** Bug Fix  
**Release Files:** `WeDebug-v0.11.2-setup-x64.exe` · `WeDebug-v0.11.2-portable-x64.exe`

### Fixed
- **Windows Release Build Failure (`E0382`) in `wedebug-native/src/main.rs`**: Hoisted `Arc::clone(&browser_state)` outside the `window.on_attach_cdp` and `window.on_attach_cdp_target` closures (lines 390/411 and 630/640) so `browser_state` is no longer moved on first capture.
- **Slint 1.19 `is-compact` Binding Loop Warnings (`wedebug-native/ui/main.slint`)**: Added explicit `x: 0px; y: 0px; width: 100%; height: 100%;` on the root wrapper `Rectangle`, titlebar brand `HorizontalLayout` (with responsive `width: is-compact ? 32px : 96px`), navbar `VerticalLayout`, and viewport `VerticalLayout` to eliminate every `is-compact` layout feedback loop and prevent runtime panics on newer Slint 1.19.x builds.

### Changed
- Synced version **`0.11.2-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.11.1-beta` — Lightweight Binary Slimming & Professional UI Polish
**Type:** Optimization & UI Polish  
**Release Files:** `WeDebug-v0.11.1-setup-x64.exe` · `WeDebug-v0.11.1-portable-x64.exe`

### Changed
- **Smaller, Faster Native Binary (`wedebug-native/Cargo.toml`)**: Removed unused `chrono` crate and added **`panic = "abort"`** alongside `opt-level = "z"`, `lto = true`, `codegen-units = 1`, and `strip = true` to trim the release Windows `.exe` size and memory footprint (still 0 MB bundled browser engine).
- **Leaner Simulator Bundle (`package.json`)**: Removed completely unused `lucide-react` dependency (all icons use lightweight Remix Icon).
- **Professional Chrome & Micro-Transitions (`wedebug-native/ui/components/reusable.slint`, `ui/styles/global.slint`, `ui/main.slint`, `src/App.tsx`)**:
  - Updated native `BrowserTab` height (`30px → 32px`) with top-only rounded corners so the active tab blends seamlessly into the navigation toolbar like Edge/Chrome.
  - Added smooth `100ms` background hover/press transitions on `ActionButton`, `BrowserIconButton`, `WindowControlButton`, and `BrowserTab`.
  - Added a centralized `Theme.statusbar-height: 24px` token and an ultra-minimal **24px bottom status bar** in both the native app and simulator showing mode (`Live CDP` / `Static HTTP` / `Ready`), host/URL, HTTP status/TTFB/DOM node count, and version; offset Split Screen overlay height and simulator toast accordingly.
- Synced version **`0.11.1-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.11.0-beta` — Web Preview, Accurate Elements/Console/Storage & Slint 1.9 Build Fix
**Type:** New Feature & Bug Fix  
**Release Files:** `WeDebug-v0.11.0-setup-x64.exe` · `WeDebug-v0.11.0-portable-x64.exe`

### Fixed
- **Windows Cargo Build Failure on Slint 1.9 (`wedebug-native/Cargo.toml`, `src/main.rs`)**: Removed the invalid `unstable-winit-030` feature (not available in Slint 1.9.x) and switched to stable **`raw-window-handle-06`** + `raw-window-handle = "0.6"` with direct Win32 `user32.dll` **`ReleaseCapture` / `SendMessageW`** (`HTCAPTION` and 8-edge `HTLEFT`/`HTRIGHT`/`HTTOP`/`HTBOTTOM` resize constants) — smooth native drag, Aero Snap, and 8-direction resize with zero extra heavy crates.
- **Accurate `Elements` Tree (`wedebug-native/src/modules/dom_inspector.rs`, `src/app/state.rs`, `src/core/cdp.rs`)**: Replaced flat landmark-only listing with a real recursive DOM walker (`html` down to depth 8, up to 220 nodes; CDP `DOM.getDocument` raised from depth 4 → 10, up to 300 nodes, skipping `#text`/`#comment` noise). Now accurately parses `id`, `class`, key attributes, short `text_preview`, real nesting depth, and CSS selector (`tag#id` / `tag.class`).
- **Accurate `Storage` & `Console` (`wedebug-native/src/core/cdp.rs`, `src/modules/storage.rs`, `src/modules/console.rs`)**:
  - Wrapped `window.localStorage` / `window.sessionStorage` / `document.cookie` reads in independent `try/catch` blocks inside CDP `storage_expr` so restricted frames no longer wipe out `IndexedDB`/`Cache Storage`/`Service Workers`.
  - Added `Network.getCookies` URL fallback and tracked **`active_cdp_ws_url`** so `eval_cdp`, `pick_element_cdp`, screenshots, and coordinate picks always hit the exact attached browser/mobile tab.
  - Added literal `localStorage`/`sessionStorage` key extraction in static `storage.rs` and external script / `console.error` / `throw new Error` checks in static `console.rs`.

### Added
- **Native Web Preview Options (`wedebug-native/ui/main.slint`, `src/core/cdp.rs`, `src/main.rs`, `Cargo.toml`)**:
  - Added a dedicated **`Preview`** button on the DevTools strip and upgraded the Split panel with **`Web Preview` | `DOM Map`** tabs.
  - **Live CDP Screenshot Preview**: Uses `Page.captureScreenshot` (decoded via lightweight pure-Rust `base64` + PNG-only `image` crate, **0 MB bundled browser engine**) rendered directly in Slint with **`Refresh`** and **click-to-pick** (`DOM.getNodeForLocation` + `DOM.describeNode` selects the exact real webpage element in `Elements`).
  - **Open App Window**: Launches the user's already-installed free system Edge/Chrome/Brave in clean chromeless `--app=<url> --remote-debugging-port=<port>` mode (direct `Command::new`, no shell).
- **Simulator Web Preview Options (`server.ts`, `InspectPreviewPane.tsx`, `BrowserChrome.tsx`)**:
  - Generated full safe `previewHtml` (up to 180 KB, scripts & `on*=` stripped, `<base href>` injected so real CSS/images render cleanly) plus `frameBlockedReason` (`X-Frame-Options` / CSP `frame-ancestors` detection).
  - Upgraded preview toolbar to **`Web Preview`**, **`Live Site`**, **`DOM Map`**, and **`Open`** external tab link, and labeled the toolbar switcher **`DevTools` / `Preview` / `Float`**.

### Changed
- Synced version **`0.11.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.10.1-beta` — Native Titlebar Controls, Smooth Drag/Resize & Toolbar Polish
**Type:** Bug Fix & UI Polish  
**Release Files:** `WeDebug-v0.10.1-setup-x64.exe` · `WeDebug-v0.10.1-portable-x64.exe`

### Fixed
- **Window Control Buttons Pinned Far-Right (`wedebug-native/ui/main.slint`)**: Removed `alignment: start` from the titlebar `HorizontalLayout` and fixed `horizontal-stretch` distribution so the draggable empty titlebar fills all remaining width and **`Minimize`, `Maximize/Restore`, and `Close` sit flush on the far right edge** at every window width.
- **Smooth Native Window Dragging (`wedebug-native/Cargo.toml`, `src/main.rs`)**: Replaced jittery manual `set_position` delta math with native OS **`drag_window()`** via Slint `unstable-winit-030` (`WinitWindowAccessor`) for silky-smooth multi-monitor DPI dragging and Windows Aero Snap.
- **8-Direction Frameless Window Resizing**: Added invisible edge and corner resize grips (`n`, `s`, `e`, `w`, `ne`, `nw`, `se`, `sw` with directional `MouseCursor` icons, active when restored) backed by native **`drag_resize_window(ResizeDirection)`**.
- **URL Omnibox Squishing & Toolbar Clutter**: Fixed `HorizontalLayout` stretch alignment on Row 2 so the URL bar spans cleanly across the toolbar with just `Back/Forward/Reload`, wide URL bar, **`Inspect`**, `Theme`, and `Export`. Moved **`Pick`, `Split`, and `Float`** to a compact right-aligned group on the DevTools tab strip and moved the **`9222` + `Attach CDP`** control into the **`Console`** header (alongside **`Remote`**).
- **Icon Vertical Alignment & Disabled Button Contrast (`reusable.slint`)**: Centered `RemixIcon` vertically inside `ActionButton` and `DiagnosticRow`, improved disabled `Inspect` button border/text legibility on dark mode, and shortened verbose tab labels (`Assets`, `React`, `Redux`, `Lightroom`, `Server`).

### Changed
- Synced version **`0.10.1-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.10.0-beta` — Inspect Mode (Split Screen, Floating Mode & Click-to-Select Elements)
**Type:** New Feature  
**Release Files:** `WeDebug-v0.10.0-setup-x64.exe` · `WeDebug-v0.10.0-portable-x64.exe`

### Added
- **3 Inspect Layout Modes (`Standard` / `Split` / `Float`)**: Added layout switcher in both the simulator (`BrowserChrome.tsx`, `App.tsx`) and native Windows app (`wedebug-native/ui/main.slint`, `src/main.rs`) with zero heavy bundled browser engine.
  - **Split Screen**: Side-by-side interactive preview + DevTools inspector (with draggable vertical resize divider in the simulator and non-overlapping docked left preview in the native Slint app).
  - **Floating Mode**: Full-width interactive preview canvas with a draggable, collapsible (and corner-resizable in simulator) floating DevTools window that can dock back to Split or close to Standard.
- **Click-to-Select Element Picker (`Alt+I`)**:
  - **Simulator (`InspectPreviewPane.tsx`, `domSelector.ts`)**: Interactive zero-JS DOM wireframe preview rendered from `report.elementsTree` (plus optional `sandbox=""` read-only HTML preview) with Desktop/Tablet `768px`/Mobile `375px` viewport switcher, hover highlight + selector readout bar, and bi-directional click-to-select sync with the `Elements` Node Inspector (auto-scrolls selected row into view).
  - **Native (`wedebug-native/src/core/cdp.rs`, `src/app/state.rs`, `ui/main.slint`)**: Clickable `ElementNodeItem` preview list in `Elements`, Split Preview, and Floating Inspector, plus real **`Pick (CDP)`** via Chrome DevTools Protocol `Overlay.setInspectMode` (`searchForNode`) + `DOM.describeNode` to click elements directly inside an attached browser or USB mobile WebView.
- **Shared DOM Selector Utility & Icons**: Extracted `src/core/domSelector.ts` (reused by `ElementsModule` and `InspectPreviewPane` with no duplication) and added `layout-split`, `window-float`, `cursor-select`, `desktop`, `tablet`, and `smartphone` icons.

### Changed
- Synced version **`0.10.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.9.0-beta` — Remote Mobile Debugging & User-Friendly UI
**Type:** New Feature  
**Release Files:** `WeDebug-v0.9.0-setup-x64.exe` · `WeDebug-v0.9.0-portable-x64.exe`

### Added
- **Dedicated `Remote` Tab (`wedebug-native/src/modules/remote_debug.rs` & `src/modules/RemoteDebugModule.tsx`)**: Registered a new `Remote` module (`group: Inspector`, accessible without inspecting a URL first) for remote mobile debugging over loopback Chrome DevTools Protocol (CDP) using free, open-source tools (0 MB bundled browser engine).
- **Mobile Setup Guides (Simulator)**: Added interactive platform tabs (`Android App (WebView)`, `Android Chrome`, `iOS Safari / WKWebView`, `Desktop Browser`), port presets (`9222`, `9223`, `9333`), custom port and Android `<PID>` inputs, 3-step visual setup cards, copy-ready `adb` / `ios-webkit-debug-proxy` commands, and an honest note that USB/ADB scanning requires the native Windows app.
- **Native CDP Target Picker & ADB USB Check (`wedebug-native/src/core/cdp.rs`, `ui/main.slint`, `src/main.rs`)**: Added `CdpTarget` / `CdpTargetItem`, `list_targets(port)` (loopback-only `127.0.0.1:{port}/json/list`), `attach_target_by_ws(ws_url, title, url)` reusing shared `capture_over_ws(...)`, and `check_adb_devices()` running `adb devices -l` directly without shell invocation. Added `Scan Targets`, `Check ADB (USB)`, `Quick Attach`, discovered target list with per-row `Attach`, and connected USB device list in the native `Remote` panel.
- **User-Friendly UI Polish**: Added a prominent **`Remote Mobile Debug`** / **`Remote Mobile`** shortcut button on the start screen in both apps and descriptive hover tooltips (`title`) on DevTools tabs in `DevToolsTabs.tsx`.

### Changed
- Synced version **`0.9.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.8.0-beta` — Custom Frameless Titlebar
**Type:** New Feature  
**Release Files:** `WeDebug-v0.8.0-setup-x64.exe` · `WeDebug-v0.8.0-portable-x64.exe`

### Added
- **Native Custom Frameless Titlebar (`wedebug-native/`)**: Enabled `no-frame: true` on `MainWindow` with a crisp `1px` outer border when restored, draggable brand/empty titlebar regions, double-click to maximize/restore, and reusable Windows-style `WindowControlButton` controls (`Minimize`, `Maximize/Restore`, and `Close` with `#c42b1c` hover).
- **Pure Slint Window Control Handlers (`wedebug-native/src/main.rs`)**: Added `drag-window`, `minimize-window`, `toggle-maximize`, and `close-window` using standard Slint 1.9 `Window` API (`position`, `scale_factor`, `set_position`, `set_minimized`, `set_maximized`, `hide`).
- **Titlebar Vector Icons**: Added `minimize`, `maximize`, and `restore` paths to `wedebug-native/ui/styles/icons.slint` and matching Remix Icons (`window-minimize`, `window-maximize`, `window-restore`) to `src/components/ui/Icon.tsx`.
- **Simulator Mirror (`BrowserChrome.tsx`)**: Added matching flush caption controls and double-click maximize/fullscreen toggle on the top tab strip.

### Changed
- Synced version **`0.8.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.7.0-beta` — Complete Elements, Console, Network, Cookies & Storage Suite
**Type:** New Feature  
**Release Files:** `WeDebug-v0.7.0-setup-x64.exe` · `WeDebug-v0.7.0-portable-x64.exe`

### Added
- **Elements**: Interactive **Node Inspector** panel with reconstructed CSS selector path (`html > body > main > h1`), tag/depth/ID/class/attribute breakdown, **Copy selector** & **Copy HTML** buttons, depth filter (`≤2`, `≤4`, `All`), and search across all sub-tabs. Native CDP `DOM.getDocument` upgraded to `depth: 4`.
- **Console**: Full log search, **Clear / Restore**, **Copy Logs**, configurable Edge/Chrome/Brave CDP launch builder (with custom port input). Native `wedebug-native/` upgraded with **`Log.enable` (`Log.entryAdded` for CORS/CSP/network/deprecation logs)**, stack trace source `file:line`, **configurable CDP port input**, **`Detach CDP`**, **`Clear`**, and **interactive JS Evaluate bar** (`Runtime.evaluate` strictly on the attached local loopback tab).
- **Network**: Full kind filters (`Doc`, `Redirect`, `JS`, `CSS`, `Img`, `Font`, `Preload`), **Internal / External scope filter**, clickable **Request Inspector** drawer with **Copy URL**, **Copy as cURL**, live **`GET`/`HEAD`/`OPTIONS` probe** via `/api/probe`, and JSON **Export**. Native CDP upgraded with HTTP method tracking (`Network.requestWillBeSent`), transfer byte sizes (`encodedDataLength`), and **`Network.loadingFailed`** (blocked/CORS errors).
- **Cookies**: Flag filter tabs (`All`, `Warnings`, `HttpOnly`, `JS-readable`, `Secure`), search, summary counts, clickable **Cookie Security Audit** drawer with exact hardened `Set-Cookie` header recommendation + copy, and redacted JSON **Export**. Native CDP captures cookie byte `size` and `Session`/`Persistent` lifetime (values remain strictly redacted).
- **Storage**: Multi-tab layout (`Overview`, searchable `Referenced Keys` with copy, `PWA & Cache` checklist, and real **WeDebug `App Local Storage` manager** with search/copy/delete). Native CDP captures `localStorage`/`sessionStorage` key byte sizes (values omitted for privacy), **`IndexedDB` database names**, **`Cache Storage` names**, **Service Worker scopes/states**, and **`Storage.getUsageAndQuota`**.

### Changed
- Surfaced attached tab origin inside live CDP status label in `wedebug-native/src/app/state.rs`.
- Synced version **`0.7.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.6.0-beta` — Lightweight DevTools Tabs & Loopback CDP Attach
**Type:** New Feature  
**Release Files:** `WeDebug-v0.6.0-setup-x64.exe` · `WeDebug-v0.6.0-portable-x64.exe`

### Added
- **5 Core DevTools Tabs** (both `wedebug-native/` Rust + Slint app and simulator, replacing flat `Headers` & `DOM` tabs with zero duplicate tabs):
  - **`Elements`**: DOM outline/tree preview, meta tags, heading structure, tag counts, and HTML snippet.
  - **`Console`**: Static script & runtime risk checks (mixed-content scripts, `eval`/`new Function`, missing SRI, inline `on*=` handlers, `console.*` calls) plus live runtime console logs & exceptions when attached via CDP.
  - **`Network`**: Document request, redirect chain, discovered subresources, and categorized HTTP response headers (plus live CDP responses).
  - **`Cookies`**: Parsed `Set-Cookie` headers and security flags (`Secure`, `HttpOnly`, `SameSite`) with cookie values strictly redacted (`[redacted, N chars]`).
  - **`Storage`**: Client-side storage API scan (`localStorage`, `sessionStorage`, `IndexedDB`, `Cache Storage`, `document.cookie`), PWA manifest, service worker registration, cookie header count, and live CDP storage key names (values omitted for privacy).
- **Lightweight Loopback CDP Attach (`wedebug-native/src/core/cdp.rs`)**: Uses pure-Rust `tokio-tungstenite` + `futures-util` to attach to the user's already-installed Edge/Chrome/WebView2 (`--remote-debugging-port=9222`, strictly restricted to `127.0.0.1` / `localhost` / `::1`) with **0 MB bundled browser engine**.
- **Toolbar `Attach CDP` Action** in `wedebug-native/ui/main.slint` with bounded capture window and honest fallback guidance when no local browser debugger is open.

### Changed
- Updated `ModuleRegistry` tab order across both stacks to `Overview`, `Elements`, `Console`, `Network`, `Cookies`, `Storage`, `Diagnostics`, `Assets`, `Performance`, `React`, `Redux`, `Lightroom`, `Server`.
- Updated clickable metric strip targets (`Status` & `Transfer` → `Network`, `DOM Nodes` → `Elements`, `TTFB` → `Performance`, `Issues`/`Findings` → `Diagnostics`).
- Removed superseded duplicate `HeadersModule.tsx` and `DomModule.tsx` simulator files.
- Synced version **`0.6.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.5.0-beta` — UX-Friendly Debug Workflow
**Type:** New Feature  
**Release Files:** `WeDebug-v0.5.0-setup-x64.exe` · `WeDebug-v0.5.0-portable-x64.exe`

### Added
- **Explicit `Inspect` & Clear-URL (`×`) controls** in the toolbar and omnibox (both `wedebug-native/` Rust + Slint app and simulator) for effortless one-click URL submission and replacement.
- **2px browser loading progress bar** directly under the navigation bar during live inspections.
- **Clickable Metric Navigation Strip** (`MetricStrip` / Slint `MetricTile`): clicking `Status` opens Headers, `TTFB` opens Performance, `Transfer` opens Assets, `DOM Nodes` opens DOM, and `Findings` opens Diagnostics, with semantic ok/warn/error value colors.
- **Recent Inspections History** on the start screen (persisted in `localStorage` on simulator, in-memory on native) with one-click re-inspect and `Clear` button, plus 3 one-click starter URLs.
- **Inline `Retry` button** inside the error banner.
- **Keyboard shortcut `Ctrl+K` / `Cmd+K`** to focus & select the address bar and **export confirmation toast** when downloading JSON reports (simulator).

### Changed
- Reordered horizontal DevTools tabs into a debugger-first workflow (`Overview`, `Diagnostics`, `Headers`, `DOM`, `Assets`, `Performance`, `React`, `Redux`, `Lightroom`, `Server`) across both `wedebug-native/src/modules/mod.rs` and `src/registry/moduleRegistry.ts`.
- Highlighted `Diagnostics` tab count in error color when `issueCount > 0`.
- Synced version **`0.5.0-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.4.1-beta` — Remove Bookmarks & Streamline Debug UI
**Type:** Fix / Cleanup  
**Release Files:** `WeDebug-v0.4.1-setup-x64.exe` · `WeDebug-v0.4.1-portable-x64.exe`

### Removed
- Removed the **Bookmarks Bar** and **omnibox bookmark star toggle** from both the native Rust + Slint app (`wedebug-native/`) and the React simulator.
- Removed `bookmarks` state, `localStorage` persistence (`wd-bookmarks`), `BookmarkEntry`, `BookmarkItem`, `BookmarkButton`, `toggle-bookmark`, and `open-bookmark` handlers.
- Removed unused `star`, `star-fill`, and `bookmark` icons from `src/components/ui/Icon.tsx` and `wedebug-native/ui/styles/icons.slint`.
- Removed unused `--wd-bookmarks-height` / `bookmarks-height` theme variables from global style files.
- Removed consumer-browser shortcut tiles from the New Tab start screen in both apps.

### Changed
- Streamlined the interface strictly for debugging: multi-tab strip (`+`, switch, close), Back/Forward/Reload history, rounded URL omnibox (HTTPS lock/globe + URL + compact `status · ttfb`), always-visible Light/Dark theme toggle, Export JSON, horizontal DevTools tabs, and a minimal start screen.
- Synced version **`0.4.1-beta`** across `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

---

## `0.4.0-beta` — Browser-like UI & Multi-Tab Navigation
**Type:** New Feature  
**Release Files:** `WeDebug-v0.4.0-setup-x64.exe` · `WeDebug-v0.4.0-portable-x64.exe`

### Added
- **Multi-Tab Browser Strip** (both native `wedebug-native/` Rust + Slint app and React simulator): open new tabs (`+`), switch between tabs, close tabs (`×`), and track per-tab loading state and titles.
- **Browser Navigation & Omnibox Toolbar**: Back, Forward, and Reload buttons with per-tab history stacks, rounded address bar with HTTPS lock/globe protocol indicator, inline status/timing summary, and working Bookmark Star toggle.
- **Bookmarks Bar**: quick-access bookmarked targets (saved in `localStorage` on simulator; add/remove via star icon on both apps) plus Sample Snapshot shortcut on the simulator.
- **Horizontal DevTools Tab Bar**: replaced the left sidebar with a Chrome/Edge DevTools-style horizontal module strip driven by `ModuleRegistry`, with inline item counts and active underline indicator.
- **Browser New Tab Start Page**: centered WeDebug logo, quick URL search bar, and clickable shortcut tiles when a tab has no loaded report yet.
- **Browser Remix Icons & Theme Tokens**: added `arrow-left`, `arrow-right`, `refresh`, `plus`, `lock`, `globe`, `star`, `star-fill`, and `bookmark` icons plus centralized chrome color/dimension tokens (`--wd-bg-chrome`, `--wd-bg-omnibox`, `bg-chrome`, `bg-omnibox`).

### Changed
- Replaced simulator `TopBar.tsx` and `Sidebar.tsx` with reusable `BrowserChrome.tsx` and `DevToolsTabs.tsx`.
- Replaced native Slint sidebar navigation with `BrowserIconButton`, `BrowserTab`, `BookmarkButton`, and `DevToolTab` in `wedebug-native/ui/components/reusable.slint`.
- Bumped version across `wedebug-native/Cargo.toml`, `wedebug-native/ui/main.slint`, `wedebug-native/installer/wedebug.iss`, `wedebug-native/README.md`, `package.json`, `index.html`, `server.ts`, `src/core/version.ts`, `src/modules/ProjectModule.tsx`, and `beta-version.md`.

### Fixed
- Clipped long URLs inside the Slint omnibox input container so text never overlaps status text or the bookmark star.
- Fixed Slint tab close button vertical centering and removed unsupported `padding-right` directly on `Text`.

---

## `0.3.0-beta` — App Icon, Minimal UI & Unique GitHub Tags
**Type:** New Feature / Fix  
**Release Files:** `WeDebug-v0.3.0-setup-x64.exe` · `WeDebug-v0.3.0-portable-x64.exe`

### Added
- **Custom Robot App Icon** (`public/app-icon.svg`, `public/manifest.webmanifest`, `wedebug-native/assets/app-icon.svg`, `AppLogo` component) with C2PA metadata stripped.
- **CI Multi-Size Windows `.ico` Generation**: `.github/workflows/release.yml` converts `app-icon.svg` to a multi-resolution `.ico` via ImageMagick on `windows-latest` and embeds it into both the EXE (`winresource`) and Inno Setup installer.
- **Always-Unique GitHub Release Tags**: release workflow queries `git ls-remote --tags origin` and appends `-b<run_number>` (or `-<run_attempt>`) if `v<version>` already exists remotely.

### Changed
- Refined dark/light theme to a minimal, flat neutral zinc/graphite workbench with no nested card boxes and hairline dividers.
- Replaced `lucide-react` usages in the simulator with Remix Icon (`remixicon`) via centralized `src/components/ui/Icon.tsx`, matching `wedebug-native/ui/styles/icons.slint`.

### Fixed
- Fixed always-visible Light/Dark theme toggle across all desktop and compact Windows snap widths.
- Fixed `release.yml` push trigger by removing conflicting `paths` filter, fixed invalid Cargo flag, and added explicit `ISCC` exit code check.
- Fixed Slint `Image` vertical alignment by wrapping it in `VerticalLayout { alignment: center; }`.

---

## `0.2.0-beta` — Advanced Inspector Modules & Installer Release CI
**Type:** New Feature  
**Release Files:** `WeDebug-v0.2.0-setup-x64.exe` · `WeDebug-v0.2.0-portable-x64.exe`

### Added
- **React Toolkit Module**: detects React, Next.js, Remix, Vue, Nuxt, Svelte, Angular, Astro, Vite, SSR/CSR mode, mount roots, and inline scripts.
- **Redux Toolkit & State Inspector**: safely detects and parses preloaded/hydration JSON state (`__NEXT_DATA__`, `__INITIAL_STATE__`, `__PRELOADED_STATE__`, `__NUXT__`, Redux/Zustand/Pinia/Apollo markers) with slice breakdown.
- **Lightroom Tools & Media Audit**: rule-based checks for image loading/dimensions, alt text, responsive viewport, color-scheme tokens, extracted hex palette, and fonts (no fake scores).
- **Server & Runtime Debugger**: origin server headers, runtime hints, CDN/edge provider, CORS, caching, redacted cookie flags, and live safe `GET`/`HEAD`/`OPTIONS` endpoint probing (`/api/probe`).
- **Inno Setup 6 Installer Script** (`wedebug-native/installer/wedebug.iss`) and direct GitHub Release publishing of both Setup EXE and Portable EXE without workflow artifact uploads.

---

## `0.1.0-alpha` — Initial Modular Foundation
**Type:** Initial Release  
**Release Files:** `WeDebug-v0.1.0-windows-x64.exe`

### Added
- Created main native Windows project in `wedebug-native/` (Rust + Slint, MIT License) alongside the interactive React + Vite simulator in the repository root.
- Established registry- and module-based architecture (`ModuleRegistry`), centralized global styling files (`ui/styles/global.slint` and `src/styles/global.css`), and reusable UI components.
- Built core inspection modules: Overview, Response Headers, DOM & Meta, Assets & Links, Diagnostics (Security/SEO/A11y), and Performance.
- Added SSRF-safe public HTTP(S) URL validator (blocks loopback/private/metadata/IPv6 local ranges, DNS verification, manual redirect hops max 5, 8s timeout, 2 MB cap), JSON report export, and initial GitHub Actions release workflow.
