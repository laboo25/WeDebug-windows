import { ACCENT_PRESETS, APP_INFO } from '../core/version';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { Button, KeyValueList, PanelHeader } from '../components/ui';

const BETA_PHASES = [
  { key: 'Phase 1 · React Toolkit', value: 'Detects React, Next.js, Remix, Vue, Nuxt, Svelte, Angular, Astro, Vite, SSR/CSR mode, and mount roots', note: 'Complete' },
  { key: 'Phase 2 · Redux Toolkit', value: 'Detects & safely parses preloaded/hydration JSON state with slice sizes and payload warnings', note: 'Complete' },
  { key: 'Phase 3 · Lightroom Tools', value: 'Media/image audit, dimensions, viewport meta, extracted hex palette, and font declarations', note: 'Complete' },
  { key: 'Phase 4 · Server & API', value: 'Origin runtimes, CDN/edge trace, CORS, redacted cookie flags, and live GET/HEAD/OPTIONS probe', note: 'Complete' },
  { key: 'Phase 5 · Version & UI', value: 'Custom app icon, minimal neutral theme, Remix Icon, and unique GitHub Release tags', note: 'Complete' },
  { key: 'Phase 6 · Debug Browser UI', value: 'Multi-tab debug chrome, Back/Forward/Reload, rounded URL omnibox, horizontal DevTools tabs (bookmarks removed)', note: 'Complete' },
  { key: 'Phase 7 · UX Workflow', value: 'Inline Inspect & clear-URL, 2px loading bar, clickable metric jump strip, Diagnostics count highlight, recent history, Retry button, Ctrl+K focus, export toast', note: 'Complete' },
  { key: 'Phase 8 · Lightweight DevTools & CDP', value: 'Elements, Console, Network, Cookies (redacted), and Storage tabs + pure-Rust loopback CDP Attach (0 MB bundled engine)', note: 'Complete' },
  { key: 'Phase 9 · Complete Core DevTools', value: 'Node Inspector & CSS selector copy, Console search/clear/copy/live JS Evaluate + Log.entryAdded, Network probe/cURL/failures/scope filters, Cookie audit drawer & remediation copy, Storage keys/IndexedDB/CacheStorage/SW/Quota & localStorage manager', note: 'Complete' },
  { key: 'Phase 10 · Custom Frameless Titlebar', value: 'Borderless native window (no-frame: true) with integrated tab strip, drag-to-move, double-click maximize, and Windows Minimize/Maximize/Close caption controls (0.8.0-beta)', note: 'Complete' },
  { key: 'Phase 11 · Remote Mobile Debugging & UI Polish', value: 'Dedicated Remote tab for Android WebView apps, Android Chrome, iOS Safari/WKWebView proxy, and desktop browsers via free adb/CDP; native target picker, USB ADB check, start-screen shortcut & tab tooltips (0.9.0-beta)', note: 'Complete' },
  { key: 'Phase 12 · Inspect Mode (Split, Float & Element Picker)', value: 'Standard/Split Screen/Floating Mode workspace, interactive click-to-select DOM canvas + sandboxed HTML preview, Alt+I shortcut, bi-directional Elements Node Inspector sync, and native CDP Overlay.setInspectMode picker (0.10.0-beta)', note: 'Complete' },
  { key: 'Phase 13 · Native Titlebar, Resize & UI Polish', value: 'Pinned caption controls far-right, frameless 8-direction resize grips, full-width URL omnibox, right-aligned Pick/Split/Float on DevTools strip, centered button icons, legible disabled Inspect & concise tab labels (0.10.1-beta)', note: 'Complete' },
  { key: 'Phase 14 · Slint 1.9 Win32 Handle Build Fix', value: 'Replaced unsupported unstable-winit-030 with stable raw-window-handle-06 and direct Win32 ReleaseCapture/SendMessageW drag & 8-edge resize (0.10.2-beta fix merged into 0.11.0-beta)', note: 'Complete' },
  { key: 'Phase 15 · Web Preview & Accurate DevTools', value: 'Live CDP Screenshot Web Preview with click-to-pick, system Edge/Chrome App Window launcher (0 MB engine), simulator styled Web Preview (base href) + Live Site iframe + DOM Map, recursive native Elements tree, safe CDP storage scan, literal static Storage keys & improved Console (0.11.0-beta)', note: 'Complete' },
  { key: 'Phase 16 · Lightweight Binary & Professional Polish', value: 'Removed unused crates/packages (chrono, lucide-react), enabled release panic = "abort" for a smaller Windows .exe, added seamless rounded active browser tabs, 100ms micro-transitions, and a minimal 24px status bar in both native and simulator (0.11.1-beta)', note: 'Complete' },
  { key: 'Phase 17 · Rust E0382 & Slint 1.19 Binding Loop Fix', value: 'Hoisted Arc::clone(&browser_state) outside on_attach_cdp and on_attach_cdp_target closures and broke Slint 1.19 is-compact layout binding loops via explicit root/layout bounds (0.11.2-beta)', note: 'Complete' },
  { key: 'Phase 18 · Status Bar Docking & Native Win32 Input Fix', value: 'Moved 24px status bar to bottom of outer VerticalLayout, added clip: true on viewport, switched Minimize/Maximize/Close to direct Win32 ShowWindow/IsZoomed/PostMessageW, cleared resize-grip overlap on caption buttons, deferred WM_NCLBUTTONDOWN with GetCursorPos + GetAsyncKeyState, and reset Slint pointer state after drag/resize so tabs and buttons never freeze (0.11.3-beta)', note: 'Complete' },
  { key: 'Phase 19 · Flat macOS-Inspired Redesign & Remix Icons', value: 'Redesigned both native Rust+Slint and simulator UI with flat 1px-hairline dark/light tokens (#0066d6 primary, #0a84ff accent), collapsible 220px sidebar grouped into Inspect/Analyze/Toolkits/Connect, outline Remix Icons, 40px title row with Windows 46x40 caption controls, 44px toolbar with inline Inspect + Port/Attach CDP + Pick/Split/Float segmented control, centered 72px-logo Welcome screen, and persisted theme/sidebar preferences (0.12.0-beta)', note: 'Complete' },
  { key: 'Phase 20 · Floating Bottom Dock & Layout Settings', value: 'Added draggable, minimizable Floating Bottom Dock mode (default) with single drop shadow, 6-dot grip handle (double-click reset, arrow-key nudge in simulator, 8px viewport clamping), grouped hairline dividers, #111113 hover tooltips, shared NAV_GROUPS registry, and toolbar Settings gear popover to switch between Bottom Dock and Sidebar layouts (plus theme and dock reset) (0.13.0-beta)', note: 'Complete' },
  { key: 'Phase 21 · Preview-First & Relative Popup Modal', value: 'Entering any website now opens its full-viewport Preview immediately; clicking Inspect or any Dock/Sidebar tool opens a polished, draggable, resizable Relative Popup Modal right above the dock (Escape/Close returns to unobstructed preview) with one-click Split View side-by-side docking — unified across both native Rust+Slint and simulator (0.14.0-beta)', note: 'Complete' },
  { key: 'Phase 22 · Clean DevTools, Copy/Select, Standard Dock & Smooth Resize', value: 'Redesigned Console (Error/Warning/Info/Log accent stripes, search, Copy All, collapsible Live CDP guide) and all tool panels with zero jargon/backticks, reusable CopyButton & text selection, zero-crate Win32 clipboard copy, compact standard 40px dock (30px buttons, 15px icons), and native Win32 WM_NCHITTEST/WM_GETMINMAXINFO/WM_SIZE subclass for silky-smooth window resize (0.15.0-beta)', note: 'Complete' },
  { key: 'Phase 23 · Modern Typography, Universal Copy, Hard Reload & URL Arrow', value: `Bound Inter (UI/Display), JetBrains Mono (data/selectors/logs), and Consolas (code/eval/ports) with macOS optical features, added text selection & Copy across every remaining tool module (plus Copy button on native Selected Element banner), added hold (480ms) and right-click Hard Reload (bypass cache) on the Refresh button, and replaced the inline URL Inspect text button with a compact primary Arrow button (v${APP_INFO.fullVersion})`, note: 'Complete' },
];

const ARCHITECTURE_ROWS = [
  { key: 'Main Project', value: `${APP_INFO.mainFolder} (${APP_INFO.mainStack}, ${APP_INFO.license} License)`, note: 'Windows App' },
  { key: 'Current Version', value: `${APP_INFO.fullVersion} (major.feature.fix)`, note: 'SemVer' },
  { key: 'Setup Installer', value: APP_INFO.windowsSetupExe, note: 'Inno Setup' },
  { key: 'Portable Binary', value: APP_INFO.windowsPortableExe, note: 'Standalone' },
  { key: 'Global Styles', value: 'wedebug-native/ui/styles/global.slint · src/styles/global.css', note: 'Centralized' },
  { key: 'Icon System', value: 'App Icon SVG/ICO · Remix Icon (Apache-2.0)', note: 'External + Internal' },
  { key: 'GitHub Tags', value: 'Always unique (vX.Y.Z or vX.Y.Z-b<run_number>)', note: 'Release CI' },
];

function ProjectView({
  accent,
  onAccentChange,
  isDark,
  onToggleTheme,
  navMode = 'dock',
  onChangeNavMode,
}: ModuleContextProps) {
  return (
    <div className="space-y-7">
      <PanelHeader
        title="Appearance & Release Info"
        subtitle="Centralized design tokens, typography system, version synchronization, and beta release milestones."
      />

      <section className="space-y-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
            Global Style Variables
          </h3>
          <p className="text-xs text-[var(--wd-text-secondary)]">
            Switch the centralized surface mode or accent token below to preview how one variable update restyles every reusable component.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onToggleTheme}>
            Mode: {isDark ? 'Dark' : 'Light'} (Switch)
          </Button>
          {onChangeNavMode && (
            <>
              <Button
                variant={navMode === 'dock' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onChangeNavMode('dock')}
              >
                Bottom Dock
              </Button>
              <Button
                variant={navMode === 'sidebar' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onChangeNavMode('sidebar')}
              >
                Sidebar
              </Button>
            </>
          )}
          {ACCENT_PRESETS.map((preset) => {
            const active = accent === preset.id;
            return (
              <Button
                key={preset.id}
                variant={active ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onAccentChange(preset.id)}
              >
                <span
                  className="h-2.5 w-2.5 rounded-sm border border-black/15"
                  style={{ backgroundColor: preset.swatch }}
                  aria-hidden="true"
                />
                <span>{preset.label}</span>
              </Button>
            );
          })}
        </div>
      </section>

      <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
        <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
          Version & Architecture Summary
        </h3>
        <KeyValueList rows={ARCHITECTURE_ROWS} monoValues={false} showCopyAll />
      </section>

      <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
        <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
          Beta Phases ({APP_INFO.roadmapFile})
        </h3>
        <KeyValueList rows={BETA_PHASES} monoValues={false} />
        <p className="wd-selectable pt-2 text-xs text-[var(--wd-text-secondary)]">
          All phases in <span className="wd-mono text-[var(--wd-text-primary)]">{APP_INFO.roadmapFile}</span> are complete for <span className="wd-mono text-[var(--wd-text-primary)]">v{APP_INFO.fullVersion}</span>.
        </p>
      </section>
    </div>
  );
}

export const projectModule: SimulatorModule = {
  id: 'project',
  label: 'Theme & Roadmap',
  group: 'Project',
  description: 'Centralized design tokens, version metadata, and beta roadmap status.',
  requiresReport: false,
  getCount: () => APP_INFO.version,
  render: (props) => <ProjectView {...props} />,
};
