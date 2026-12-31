import { type FormEvent, type RefObject, useEffect, useRef, useState } from 'react';
import type { BrowserTabState, InspectLayoutMode } from '../../core/types';
import type { NavLayoutMode } from '../../registry/navGroups';
import { AppLogo, Icon, type IconName } from '../ui';

export interface BrowserChromeProps {
  tabs: BrowserTabState[];
  activeTab: BrowserTabState;
  addressInputRef: RefObject<HTMLInputElement | null>;
  navMode: NavLayoutMode;
  onChangeNavMode: (mode: NavLayoutMode) => void;
  onResetDock: () => void;
  onOpenProject: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  cdpPort: string;
  onCdpPortChange: (port: string) => void;
  onAttachCdp: () => void;
  onSelectTab: (id: number) => void;
  onCloseTab: (id: number) => void;
  onNewTab: () => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onHardReload: () => void;
  onUrlInputChange: (val: string) => void;
  onClearUrl: () => void;
  onSubmitUrl: (e: FormEvent) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onExportJson: () => void;
  layoutMode: InspectLayoutMode;
  onChangeLayoutMode: (mode: InspectLayoutMode) => void;
  isPickMode: boolean;
  onTogglePickMode: () => void;
  isMaximized?: boolean;
  onMinimizeWindow?: () => void;
  onToggleMaximize?: () => void;
  onCloseWindow?: () => void;
}

function ToolbarIconButton({
  icon,
  label,
  onClick,
  disabled = false,
  className = '',
  size = 'md',
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`wd-focus inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] text-[var(--muted)] transition-colors duration-100 hover:bg-[var(--wd-bg-hover)] hover:text-[var(--text)] disabled:pointer-events-none disabled:opacity-35 ${className}`}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

/**
 * Flat 2-row header matching the WeDebug Design Specification:
 * Row 1 (40px): optional Brand (when sidebar hidden), sidebar toggle, rounded tabs, +, Windows 46x40 caption controls.
 * Row 2 (44px): Back/Forward/Reload, address field with inline Inspect, Port | Attach CDP, Pick | Split | Float, Theme, Download.
 */
export function BrowserChrome({
  tabs,
  activeTab,
  addressInputRef,
  navMode,
  onChangeNavMode,
  onResetDock,
  onOpenProject,
  sidebarOpen,
  onToggleSidebar,
  cdpPort,
  onCdpPortChange,
  onAttachCdp,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onBack,
  onForward,
  onReload,
  onHardReload,
  onUrlInputChange,
  onClearUrl,
  onSubmitUrl,
  isDark,
  onToggleTheme,
  onExportJson,
  layoutMode,
  onChangeLayoutMode,
  isPickMode,
  onTogglePickMode,
  isMaximized = false,
  onMinimizeWindow,
  onToggleMaximize,
  onCloseWindow,
}: BrowserChromeProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reloadMenuOpen, setReloadMenuOpen] = useState(false);
  const [isHoldingReload, setIsHoldingReload] = useState(false);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const reloadMenuRef = useRef<HTMLDivElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef(false);
  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;
  const hasReport = Boolean(activeTab.report);
  const showHeaderBrand = navMode === 'dock' || !sidebarOpen;

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setIsHoldingReload(false);
  };

  useEffect(() => {
    return () => clearHoldTimer();
  }, []);

  useEffect(() => {
    if (!settingsOpen && !reloadMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (settingsOpen && settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
      if (reloadMenuOpen && reloadMenuRef.current && !reloadMenuRef.current.contains(e.target as Node)) {
        setReloadMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        setReloadMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [settingsOpen, reloadMenuOpen]);

  return (
    <header className="relative z-30 shrink-0 border-b border-[var(--line)] bg-[var(--bar)]">
      {/* Row 1: Title Row (40px) */}
      <div className="flex h-[var(--wd-titlebar-height)] items-center gap-1.5 pl-3 pr-0 select-none">
        {showHeaderBrand && (
          <div
            onDoubleClick={onToggleMaximize}
            className="mr-2 ml-0.5 flex shrink-0 items-center gap-2"
          >
            <AppLogo size={22} />
            <span className="whitespace-nowrap text-[13px] font-semibold tracking-[-0.01em] text-[var(--text)]">
              WeDebug
            </span>
          </div>
        )}

        {/* Sidebar Toggle (shown in Sidebar mode only) */}
        {navMode === 'sidebar' && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            aria-pressed={sidebarOpen}
            title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            className="wd-focus inline-flex h-[28px] w-[30px] shrink-0 items-center justify-center rounded-[7px] text-[var(--text)] transition-colors duration-100 hover:bg-[var(--wd-bg-hover)]"
          >
            <Icon name="sidebar-toggle" size="lg" />
          </button>
        )}

        {/* Rounded Tabs (200x28, radius 8px) */}
        <div
          role="tablist"
          aria-label="Open debugger tabs"
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`group flex h-[28px] w-[200px] min-w-[120px] shrink-0 cursor-pointer items-center gap-2 rounded-[8px] px-2.5 text-[12px] transition-colors duration-100 ${
                  isActive
                    ? 'bg-[var(--fill)] font-medium text-[var(--text)]'
                    : 'bg-transparent text-[var(--muted)] hover:bg-[var(--wd-bg-hover)] hover:text-[var(--text)]'
                }`}
              >
                <Icon
                  name={tab.isLoading ? 'refresh' : 'globe'}
                  size="sm"
                  className={
                    tab.isLoading
                      ? 'animate-spin text-[var(--text)]'
                      : isActive
                        ? 'text-[var(--text)]'
                        : 'text-[var(--muted)]'
                  }
                />
                <span className="min-w-0 flex-1 truncate whitespace-nowrap">
                  {tab.isLoading ? 'Inspecting...' : tab.title}
                </span>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Close ${tab.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    className="wd-focus -mr-1 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] text-[var(--muted)] transition-colors hover:bg-[var(--sel)] hover:text-[var(--text)]"
                  >
                    <Icon name="close" size="xs" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* New Tab (+) Button (28x28, radius 7px) */}
        <button
          type="button"
          onClick={onNewTab}
          aria-label="New tab"
          title="New tab"
          className="wd-focus inline-flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[7px] text-[var(--muted)] transition-colors duration-100 hover:bg-[var(--wd-bg-hover)] hover:text-[var(--text)]"
        >
          <Icon name="plus" size="lg" />
        </button>

        {/* Expanding Titlebar Spacer */}
        <div
          onDoubleClick={onToggleMaximize}
          aria-hidden="true"
          className="h-full min-w-[16px] flex-1"
        />

        {/* Windows-Style Window Controls (46x40 square) */}
        <div className="hidden h-full shrink-0 items-stretch sm:flex">
          <button
            type="button"
            onClick={onMinimizeWindow}
            aria-label="Minimize window"
            title="Minimize"
            className="wd-focus-inset inline-flex h-[40px] w-[46px] items-center justify-center text-[var(--muted)] transition-colors hover:bg-[var(--wd-bg-win-hover)] hover:text-[var(--text)]"
          >
            <Icon name="window-minimize" size="xs" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
            title={isMaximized ? 'Restore' : 'Maximize'}
            className="wd-focus-inset inline-flex h-[40px] w-[46px] items-center justify-center text-[var(--muted)] transition-colors hover:bg-[var(--wd-bg-win-hover)] hover:text-[var(--text)]"
          >
            <Icon name={isMaximized ? 'window-restore' : 'window-maximize'} size="xs" />
          </button>
          <button
            type="button"
            onClick={onCloseWindow}
            aria-label="Close window"
            title="Close"
            className="wd-focus-inset inline-flex h-[40px] w-[46px] items-center justify-center text-[var(--muted)] transition-colors hover:bg-[var(--danger)] hover:text-white"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>
      </div>

      {/* Row 2: Main Toolbar (44px, wraps cleanly on narrow screens) */}
      <div className="flex min-h-[var(--wd-toolbar-height)] flex-wrap items-center gap-[10px] px-3 pt-1 pb-[8px]">
        {/* Back / Forward / Reload */}
        <div className="flex shrink-0 items-center gap-0.5">
          <ToolbarIconButton
            icon="arrow-left"
            label="Back"
            onClick={onBack}
            disabled={!canGoBack}
            size="lg"
          />
          <ToolbarIconButton
            icon="arrow-right"
            label="Forward"
            onClick={onForward}
            disabled={!canGoForward}
            size="lg"
            className="hidden sm:inline-flex"
          />
          <div ref={reloadMenuRef} className="relative">
            <button
              type="button"
              disabled={activeTab.isLoading || !activeTab.urlInput.trim()}
              aria-label={activeTab.isLoading ? 'Loading page' : 'Reload (hold or right-click for Hard Reload)'}
              aria-haspopup="menu"
              aria-expanded={reloadMenuOpen}
              title="Reload · Hold or right-click for Hard Reload"
              onMouseDown={(e) => {
                if (e.button !== 0 || activeTab.isLoading || !activeTab.urlInput.trim()) return;
                holdTriggeredRef.current = false;
                setIsHoldingReload(true);
                holdTimerRef.current = window.setTimeout(() => {
                  holdTriggeredRef.current = true;
                  setIsHoldingReload(false);
                  onHardReload();
                }, 480);
              }}
              onMouseUp={clearHoldTimer}
              onMouseLeave={clearHoldTimer}
              onClick={() => {
                if (holdTriggeredRef.current) {
                  holdTriggeredRef.current = false;
                  return;
                }
                setReloadMenuOpen(false);
                onReload();
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                clearHoldTimer();
                if (activeTab.isLoading || !activeTab.urlInput.trim()) return;
                setReloadMenuOpen((prev) => !prev);
              }}
              className={`wd-focus inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] transition-colors duration-100 hover:bg-[var(--wd-bg-hover)] hover:text-[var(--text)] disabled:pointer-events-none disabled:opacity-35 ${
                isHoldingReload
                  ? 'bg-[var(--wd-accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]'
                  : reloadMenuOpen
                    ? 'bg-[var(--sel)] text-[var(--text)]'
                    : 'text-[var(--muted)]'
              }`}
            >
              <Icon
                name="refresh"
                size="md"
                className={activeTab.isLoading ? 'animate-spin' : ''}
              />
            </button>

            {reloadMenuOpen && (
              <div
                role="menu"
                aria-label="Reload options"
                className="wd-dock-shadow absolute top-[36px] left-0 z-50 w-[212px] rounded-[10px] border border-[var(--line)] bg-[var(--side)] p-1.5 text-[12px]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setReloadMenuOpen(false);
                    onReload();
                  }}
                  className="wd-focus flex h-[30px] w-full items-center justify-between gap-2 rounded-[6px] px-2.5 text-left text-[var(--text)] transition-colors hover:bg-[var(--wd-bg-hover)]"
                >
                  <span className="flex items-center gap-2">
                    <Icon name="refresh" size="xs" className="text-[var(--muted)]" />
                    <span>Reload</span>
                  </span>
                  <span className="wd-mono text-[10.5px] text-[var(--muted)]">Ctrl+R</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setReloadMenuOpen(false);
                    onHardReload();
                  }}
                  className="wd-focus flex h-[30px] w-full items-center justify-between gap-2 rounded-[6px] px-2.5 text-left font-medium text-[var(--text)] transition-colors hover:bg-[var(--wd-bg-hover)]"
                >
                  <span className="flex items-center gap-2">
                    <Icon name="refresh" size="xs" className="text-[var(--accent)]" />
                    <span>Hard Reload</span>
                  </span>
                  <span className="wd-mono text-[10.5px] text-[var(--muted)]">No cache</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Address Field with Inline Arrow Submit Button */}
        <form
          onSubmit={onSubmitUrl}
          className="flex h-[30px] flex-[1_1_220px] items-center gap-1 rounded-[8px] bg-[var(--fill)] pr-[3px] pl-[11px] focus-within:outline focus-within:outline-1 focus-within:outline-[var(--accent)]"
        >
          <input
            ref={addressInputRef}
            type="text"
            inputMode="url"
            value={activeTab.urlInput}
            onChange={(e) => onUrlInputChange(e.target.value)}
            placeholder="Enter website URL"
            aria-label="Address bar"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none"
          />
          {activeTab.urlInput && (
            <button
              type="button"
              onClick={onClearUrl}
              aria-label="Clear URL"
              title="Clear URL"
              className="wd-focus inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[5px] text-[var(--muted)] hover:bg-[var(--sel)] hover:text-[var(--text)]"
            >
              <Icon name="close" size="xs" />
            </button>
          )}
          <button
            type="submit"
            disabled={activeTab.isLoading}
            aria-label={activeTab.isLoading ? 'Loading URL' : 'Go and inspect URL'}
            title={activeTab.isLoading ? 'Inspecting...' : 'Go & Inspect'}
            className="wd-focus wd-btn-hover inline-flex h-[24px] w-[28px] shrink-0 items-center justify-center rounded-[6px] bg-[var(--primary)] text-white transition-[filter] duration-100 disabled:pointer-events-none disabled:opacity-50"
          >
            <Icon
              name={activeTab.isLoading ? 'refresh' : 'arrow-right'}
              size="sm"
              className={activeTab.isLoading ? 'animate-spin' : ''}
            />
          </button>
        </form>

        {/* CDP Port + Attach CDP Group (shown once a page is open or Remote tools active) */}
        {(hasReport || activeTab.activeModuleId === 'remote') && (
          <div className="hidden h-[30px] shrink-0 items-center gap-1.5 rounded-[8px] bg-[var(--fill)] pr-[3px] pl-[10px] md:flex">
            <label
              htmlFor="wd-cdp-port"
              className="text-[12px] text-[var(--muted)] select-none"
            >
              Port
            </label>
            <input
              id="wd-cdp-port"
              type="text"
              inputMode="numeric"
              value={cdpPort}
              onChange={(e) => onCdpPortChange(e.target.value.replace(/[^\d]/g, '').slice(0, 5))}
              aria-label="CDP port"
              className="wd-tabular w-[42px] bg-transparent text-center text-[12px] text-[var(--text)] focus:outline-none"
            />
            <button
              type="button"
              onClick={onAttachCdp}
              className="wd-focus wd-btn-hover inline-flex h-[24px] shrink-0 items-center justify-center rounded-[6px] border border-[var(--line)] bg-[var(--raised)] px-2.5 text-[12px] font-medium text-[var(--text)] transition-[filter] duration-100"
            >
              Attach CDP
            </button>
          </div>
        )}

        {/* Segmented Control: Pick | Split | Popup (shown when a report is loaded) */}
        {hasReport && (
          <div
            role="group"
            aria-label="Inspect layout mode"
            className="hidden h-[30px] shrink-0 items-center gap-0.5 rounded-[8px] bg-[var(--fill)] p-[3px] lg:flex"
          >
            <button
              type="button"
              onClick={onTogglePickMode}
              aria-pressed={isPickMode}
              title="Pick Element (Alt+I)"
              className={`wd-focus inline-flex h-[24px] items-center rounded-[6px] px-2.5 text-[12px] font-medium transition-colors ${
                isPickMode
                  ? 'bg-[var(--raised)] font-semibold text-[var(--text)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              Pick
            </button>
            <button
              type="button"
              onClick={() => onChangeLayoutMode(layoutMode === 'split' ? 'standard' : 'split')}
              aria-pressed={layoutMode === 'split'}
              title="Split view (Preview + Inspector)"
              className={`wd-focus inline-flex h-[24px] items-center rounded-[6px] px-2.5 text-[12px] font-medium transition-colors ${
                layoutMode === 'split'
                  ? 'bg-[var(--raised)] font-semibold text-[var(--text)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              Split
            </button>
            <button
              type="button"
              onClick={() => onChangeLayoutMode(layoutMode === 'floating' ? 'standard' : 'floating')}
              aria-pressed={layoutMode === 'floating'}
              title="Open inspector in a relative popup modal"
              className={`wd-focus inline-flex h-[24px] items-center rounded-[6px] px-2.5 text-[12px] font-medium transition-colors ${
                layoutMode === 'floating'
                  ? 'bg-[var(--raised)] font-semibold text-[var(--text)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              Popup
            </button>
          </div>
        )}

        {/* Utility Icons: Theme + Download + Settings */}
        <div ref={settingsRef} className="relative flex shrink-0 items-center gap-0.5">
          <ToolbarIconButton
            icon={isDark ? 'sun' : 'moon'}
            label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={onToggleTheme}
            className="text-[var(--text)]"
          />
          {hasReport && (
            <ToolbarIconButton
              icon="download"
              label="Export report JSON"
              onClick={onExportJson}
              className="text-[var(--text)]"
            />
          )}
          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-label="Layout and theme settings"
            aria-expanded={settingsOpen}
            title="Settings (Sidebar / Bottom Dock)"
            className={`wd-focus inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[7px] text-[var(--text)] transition-colors duration-100 hover:bg-[var(--wd-bg-hover)] ${
              settingsOpen ? 'bg-[var(--sel)] text-[var(--accent)]' : ''
            }`}
          >
            <Icon name="settings" size="md" />
          </button>

          {settingsOpen && (
            <div
              role="dialog"
              aria-label="Appearance settings"
              className="wd-dock-shadow absolute top-[36px] right-0 z-50 w-[236px] rounded-[12px] border border-[var(--line)] bg-[var(--side)] p-3 text-[12px]"
            >
              <div className="mb-2 text-[11px] font-semibold text-[var(--muted)]">
                Navigation Layout
              </div>
              <div
                role="group"
                aria-label="Navigation layout mode"
                className="mb-3 grid grid-cols-2 gap-1 rounded-[8px] bg-[var(--fill)] p-[3px]"
              >
                <button
                  type="button"
                  aria-pressed={navMode === 'dock'}
                  onClick={() => onChangeNavMode('dock')}
                  className={`wd-focus h-[26px] rounded-[6px] text-[12px] font-medium transition-colors ${
                    navMode === 'dock'
                      ? 'bg-[var(--raised)] font-semibold text-[var(--text)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Bottom Dock
                </button>
                <button
                  type="button"
                  aria-pressed={navMode === 'sidebar'}
                  onClick={() => onChangeNavMode('sidebar')}
                  className={`wd-focus h-[26px] rounded-[6px] text-[12px] font-medium transition-colors ${
                    navMode === 'sidebar'
                      ? 'bg-[var(--raised)] font-semibold text-[var(--text)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Sidebar
                </button>
              </div>

              <div className="mb-2 text-[11px] font-semibold text-[var(--muted)]">
                Appearance
              </div>
              <div
                role="group"
                aria-label="Theme mode"
                className="mb-3 grid grid-cols-2 gap-1 rounded-[8px] bg-[var(--fill)] p-[3px]"
              >
                <button
                  type="button"
                  aria-pressed={isDark}
                  onClick={() => { if (!isDark) onToggleTheme(); }}
                  className={`wd-focus h-[26px] rounded-[6px] text-[12px] font-medium transition-colors ${
                    isDark
                      ? 'bg-[var(--raised)] font-semibold text-[var(--text)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Dark
                </button>
                <button
                  type="button"
                  aria-pressed={!isDark}
                  onClick={() => { if (isDark) onToggleTheme(); }}
                  className={`wd-focus h-[26px] rounded-[6px] text-[12px] font-medium transition-colors ${
                    !isDark
                      ? 'bg-[var(--raised)] font-semibold text-[var(--text)]'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Light
                </button>
              </div>

              <div className="flex flex-col gap-1 border-t border-[var(--line)] pt-2">
                {navMode === 'dock' && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetDock();
                      setSettingsOpen(false);
                    }}
                    className="wd-focus flex h-[28px] w-full items-center justify-between rounded-[6px] px-2 text-left text-[12px] text-[var(--text)] transition-colors hover:bg-[var(--wd-bg-hover)]"
                  >
                    <span>Reset dock position</span>
                    <Icon name="refresh" size="xs" className="text-[var(--muted)]" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onOpenProject();
                    setSettingsOpen(false);
                  }}
                  className="wd-focus flex h-[28px] w-full items-center justify-between rounded-[6px] px-2 text-left text-[12px] text-[var(--text)] transition-colors hover:bg-[var(--wd-bg-hover)]"
                >
                  <span>More settings & roadmap</span>
                  <Icon name="arrow-right" size="xs" className="text-[var(--muted)]" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2px loading progress bar */}
      {activeTab.isLoading && (
        <div className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] overflow-hidden bg-transparent">
          <div className="wd-loading-bar h-full w-1/3 bg-[var(--accent)]" />
        </div>
      )}
    </header>
  );
}
