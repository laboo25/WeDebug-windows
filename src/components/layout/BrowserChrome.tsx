import type { FormEvent, RefObject } from 'react';
import type { BrowserTabState } from '../../core/types';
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
}: BrowserChromeProps) {
  const canGoBack = activeTab.historyIndex > 0;
  const canGoForward = activeTab.historyIndex < activeTab.history.length - 1;
  const isSecure = activeTab.urlInput.trim().toLowerCase().startsWith('https://');

  return (
    <header className="sticky top-0 z-30 shrink-0 bg-[var(--wd-bg-chrome)]">
      {/* Row 1: Debugger Tab Strip */}
      <div className="flex h-[var(--wd-tabbar-height)] items-end gap-1.5 px-2 pt-1.5 sm:px-3">
        <div className="mb-1.5 mr-1 flex shrink-0 items-center gap-2 pl-1">
          <AppLogo size={20} />
          <span className="hidden whitespace-nowrap text-[12.5px] font-semibold tracking-[-0.01em] text-[var(--wd-text-primary)] sm:inline">
            WeDebug
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Open debugger tabs"
          className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
