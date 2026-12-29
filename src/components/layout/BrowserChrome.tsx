import type { FormEvent, RefObject } from 'react';
import type { BrowserTabState, InspectLayoutMode } from '../../core/types';
import { AppLogo, Button, Icon } from '../ui';

export interface BrowserChromeProps {
  tabs: BrowserTabState[];
  activeTab: BrowserTabState;
  addressInputRef: RefObject<HTMLInputElement | null>;
  onSelectTab: (id: number) => void;
  onCloseTab: (id: number) => void;
  onNewTab: () => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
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

function BrowserIconButton({
  icon,
  label,
  onClick,
  disabled = false,
  className = '',
}: {
  icon: 'arrow-left' | 'arrow-right' | 'refresh' | 'plus' | 'close' | 'sun' | 'moon' | 'download';
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`wd-focus inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--wd-text-secondary)] transition-colors duration-150 hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)] disabled:pointer-events-none disabled:opacity-35 ${className}`}
    >
      <Icon name={icon} size="md" />
    </button>
  );
}

export function BrowserChrome({
  tabs,
  activeTab,
  addressInputRef,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onBack,
  onForward,
  onReload,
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
  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;
  const isSecure = activeTab.urlInput.trim().toLowerCase().startsWith('https://');

  return (
    <header className="sticky top-0 z-30 shrink-0 bg-[var(--wd-bg-chrome)]">
      {/* Row 1: Custom Frameless Titlebar + Debugger Tab Strip */}
      <div className="flex h-[var(--wd-tabbar-height)] select-none items-end gap-1.5 pl-2 sm:pl-3">
        <div
          onDoubleClick={onToggleMaximize}
          className="mb-1.5 mr-1 flex shrink-0 items-center gap-2 pl-1"
        >
          <AppLogo size={20} />
          <span className="hidden whitespace-nowrap text-[12.5px] font-semibold tracking-[-0.01em] text-[var(--wd-text-primary)] sm:inline">
            WeDebug
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Open debugger tabs"
          className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto pt-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`group flex h-[32px] max-w-[210px] min-w-[108px] flex-1 cursor-pointer items-center gap-2 rounded-t-[var(--wd-radius-md)] px-3 text-[12px] transition-colors duration-150 ${
                  isActive
                    ? 'bg-[var(--wd-bg-surface)] font-medium text-[var(--wd-text-primary)]'
                    : 'bg-transparent text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-hover)]/70 hover:text-[var(--wd-text-primary)]'
                }`}
              >
                <Icon
                  name={tab.isLoading ? 'refresh' : tab.report ? 'globe' : 'search'}
                  size="xs"
                  className={
                    tab.isLoading
                      ? 'animate-spin text-[var(--wd-text-primary)]'
                      : isActive
                        ? 'text-[var(--wd-text-secondary)]'
                        : 'text-[var(--wd-text-muted)]'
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
                    className="wd-focus -mr-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[var(--wd-text-muted)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]"
                  >
                    <Icon name="close" size="xs" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={onNewTab}
            aria-label="New tab"
            title="New tab"
            className="wd-focus mb-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--wd-text-secondary)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]"
          >
            <Icon name="plus" size="sm" />
          </button>

          {/* Draggable / double-click-to-maximize empty titlebar region */}
          <div
            onDoubleClick={onToggleMaximize}
            aria-hidden="true"
            className="h-[32px] min-w-[24px] flex-1"
          />
        </div>

        {/* Custom Windows Caption Controls (Minimize / Maximize-Restore / Close) */}
        <div className="hidden h-full shrink-0 items-stretch sm:flex">
          <button
            type="button"
            onClick={onMinimizeWindow}
            aria-label="Minimize window"
            title="Minimize"
            className="wd-focus inline-flex w-[42px] items-center justify-center text-[var(--wd-text-secondary)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]"
          >
            <Icon name="window-minimize" size="xs" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
            title={isMaximized ? 'Restore' : 'Maximize'}
            className="wd-focus inline-flex w-[42px] items-center justify-center text-[var(--wd-text-secondary)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]"
          >
            <Icon name={isMaximized ? 'window-restore' : 'window-maximize'} size="xs" />
          </button>
          <button
            type="button"
            onClick={onCloseWindow}
            aria-label="Close window"
            title="Close"
            className="wd-focus inline-flex w-[42px] items-center justify-center text-[var(--wd-text-secondary)] transition-colors hover:bg-[#c42b1c] hover:text-white"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>
      </div>

      {/* Row 2: UX-Friendly Navigation & URL Omnibox Toolbar */}
      <div className="relative flex h-[var(--wd-navbar-height)] items-center gap-1.5 border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-2 sm:gap-2 sm:px-3">
        <div className="flex shrink-0 items-center gap-0.5">
          <BrowserIconButton
            icon="arrow-left"
            label="Back"
            onClick={onBack}
            disabled={!canGoBack}
          />
          <BrowserIconButton
            icon="arrow-right"
            label="Forward"
            onClick={onForward}
            disabled={!canGoForward}
            className="hidden sm:inline-flex"
          />
          <BrowserIconButton
            icon="refresh"
            label={activeTab.isLoading ? 'Loading page' : 'Reload and inspect'}
            onClick={onReload}
            disabled={activeTab.isLoading || !activeTab.urlInput.trim()}
          />
        </div>

        <form onSubmit={onSubmitUrl} className="flex min-w-0 flex-1 items-center gap-1.5">
          <div className="flex h-[32px] min-w-0 flex-1 items-center gap-2 rounded-[var(--wd-radius-omnibox)] border border-transparent bg-[var(--wd-bg-omnibox)] px-3 transition-colors focus-within:border-[var(--wd-border-strong)] focus-within:bg-[var(--wd-bg-surface)] hover:border-[var(--wd-border-subtle)]">
            <Icon
              name={isSecure ? 'lock' : 'globe'}
              size="xs"
              className={isSecure ? 'text-[var(--wd-status-ok)]' : 'text-[var(--wd-text-muted)]'}
            />
            <input
              ref={addressInputRef}
              type="text"
              inputMode="url"
              value={activeTab.urlInput}
              onChange={(e) => onUrlInputChange(e.target.value)}
              placeholder="Enter website or API URL... (Ctrl+K)"
              aria-label="Address bar"
              className="wd-mono min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--wd-text-primary)] placeholder:text-[var(--wd-text-muted)] focus:outline-none"
            />
            {activeTab.report && !activeTab.isLoading && (
              <span className="wd-mono hidden shrink-0 whitespace-nowrap text-[11px] text-[var(--wd-text-muted)] md:inline">
                {activeTab.report.statusCode} · {Math.round(activeTab.report.ttfbMs)} ms
              </span>
            )}
            {activeTab.urlInput && (
              <button
                type="button"
                onClick={onClearUrl}
                aria-label="Clear URL"
                title="Clear URL"
                className="wd-focus -mr-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[var(--wd-text-muted)] transition-colors hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]"
              >
                <Icon name="close" size="xs" />
              </button>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={activeTab.isLoading || !activeTab.urlInput.trim()}
            className="hidden h-[32px] px-3.5 sm:inline-flex"
          >
            {activeTab.isLoading ? 'Checking...' : 'Inspect'}
          </Button>
        </form>

        {/* Inspect Mode (Pick Element + Standard / Split / Float) */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onTogglePickMode}
            disabled={!activeTab.report}
            aria-label="Toggle click-to-select element picker"
            aria-pressed={isPickMode}
            title="Pick Element (Alt+I)"
            className={`wd-focus inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--wd-radius-sm)] border transition-colors disabled:pointer-events-none disabled:opacity-35 ${
              isPickMode
                ? 'border-[var(--wd-status-info)] bg-[var(--wd-status-info)]/15 text-[var(--wd-status-info)]'
                : 'border-transparent text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]'
            }`}
          >
            <Icon name="cursor-select" size="sm" />
          </button>

          <div
            role="group"
            aria-label="Inspect layout mode"
            className="hidden items-center rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] p-0.5 md:flex"
          >
            {([
              { id: 'standard', label: 'DevTools', title: 'Full DevTools view' },
              { id: 'split', label: 'Preview', title: 'Split screen Web Preview + DevTools' },
              { id: 'floating', label: 'Float', title: 'Floating draggable DevTools over Web Preview' },
            ] as const).map((item) => {
              const active = layoutMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeLayoutMode(item.id)}
                  title={item.title}
                  aria-pressed={active}
                  className={`wd-focus inline-flex h-[24px] items-center gap-1 rounded-[4px] px-2 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--wd-bg-surface)] text-[var(--wd-text-primary)] shadow-xs'
                      : 'text-[var(--wd-text-secondary)] hover:text-[var(--wd-text-primary)]'
                  }`}
                >
                  {item.id === 'split' && <Icon name="layout-split" size="xs" />}
                  {item.id === 'floating' && <Icon name="window-float" size="xs" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Theme Toggle (always visible) + Export JSON */}
        <div className="flex shrink-0 items-center gap-0.5">
          <BrowserIconButton
            icon={isDark ? 'sun' : 'moon'}
            label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={onToggleTheme}
          />
          <BrowserIconButton
            icon="download"
            label="Export report JSON"
            onClick={onExportJson}
            disabled={!activeTab.report}
            className="hidden sm:inline-flex"
          />
        </div>

        {/* Real 2px browser loading progress bar */}
        {activeTab.isLoading && (
          <div className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] overflow-hidden bg-transparent">
            <div className="wd-loading-bar h-full w-1/3 bg-[var(--wd-accent)]" />
          </div>
        )}
      </div>
    </header>
  );
}
