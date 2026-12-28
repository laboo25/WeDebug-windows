# WeDebug Changelog

All version updates are tracked here using the **`major-update.new-feature.fix-bug`** convention.
Every project update must add or update its corresponding entry in this file and in `beta-version.md`.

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
