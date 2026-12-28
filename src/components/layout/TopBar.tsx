import type { FormEvent } from 'react';
import { Button, Icon } from '../ui';

export interface TopBarProps {
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  onSubmitUrl: (e: FormEvent) => void;
  isLoading: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  hasReport: boolean;
  onExportJson: () => void;
  onOpenMobileMenu: () => void;
}

export function TopBar({
  urlInput,
  onUrlInputChange,
  onSubmitUrl,
  isLoading,
  isDark,
  onToggleTheme,
  hasReport,
  onExportJson,
  onOpenMobileMenu,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-[var(--wd-topbar-height)] shrink-0 items-center gap-3 border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-3 sm:gap-6 sm:px-6">
      <div className="flex shrink-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open modules menu"
          className="wd-focus inline-flex h-[34px] w-[34px] items-center justify-center rounded-[var(--wd-radius-md)] text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-surface-alt)] hover:text-[var(--wd-text-primary)] lg:hidden"
        >
          <Icon name="menu" size="md" />
        </button>
        <span className="hidden whitespace-nowrap text-[15px] font-semibold tracking-[-0.02em] text-[var(--wd-text-primary)] sm:inline">
          WeDebug
        </span>
      </div>

      <form onSubmit={onSubmitUrl} className="mx-auto flex min-w-0 max-w-2xl flex-1 items-center gap-2">
        <div className="relative flex min-w-0 flex-1 items-center">
          <Icon
            name="search"
            size="sm"
            className="pointer-events-none absolute left-3 text-[var(--wd-text-muted)]"
          />
          <input
            type="text"
            inputMode="url"
            value={urlInput}
            onChange={(e) => onUrlInputChange(e.target.value)}
            placeholder="Enter website or API URL..."
            aria-label="Website URL to inspect"
            className="wd-focus wd-mono h-[34px] min-w-0 w-full rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-canvas)] pl-9 pr-3 text-[12.5px] text-[var(--wd-text-primary)] placeholder:text-[var(--wd-text-muted)] transition-colors hover:border-[var(--wd-border-strong)]"
          />
        </div>
        <Button type="submit" variant="primary" disabled={isLoading}>
          <span>{isLoading ? 'Checking...' : 'Inspect'}</span>
        </Button>
      </form>

      <div className="flex shrink-0 items-center gap-1">
        {/* Theme toggle always visible on every viewport width */}
        <Button
          variant="ghost"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="px-2.5"
        >
          <Icon name={isDark ? 'sun' : 'moon'} size="md" />
        </Button>
        <Button
          variant="ghost"
          onClick={onExportJson}
          disabled={!hasReport}
          aria-label="Export report JSON"
          title="Export report JSON"
          className="hidden px-2.5 sm:inline-flex"
        >
          <Icon name="download" size="md" />
        </Button>
      </div>
    </header>
  );
}
