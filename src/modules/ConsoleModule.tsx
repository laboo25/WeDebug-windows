import { useMemo, useState } from 'react';
import {
  Button,
  CodeViewer,
  CopyButton,
  FilterTabs,
  Icon,
  PanelHeader,
  SearchField,
} from '../components/ui';
import type { IconName } from '../components/ui';
import type { ConsoleSignalEntry, ModuleContextProps, SimulatorModule } from '../core/types';

type ConsoleFilter = 'all' | 'error' | 'warn' | 'info' | 'log';

const LEVEL_META: Record<
  ConsoleSignalEntry['level'],
  { label: string; color: string; stripe: string; rowBg: string; icon: IconName }
> = {
  error: {
    label: 'Error',
    color: 'var(--wd-status-error)',
    stripe: 'border-l-[var(--wd-status-error)]',
    rowBg: 'bg-[var(--wd-status-error)]/[0.04]',
    icon: 'error',
  },
  warn: {
    label: 'Warning',
    color: 'var(--wd-status-warn)',
    stripe: 'border-l-[var(--wd-status-warn)]',
    rowBg: 'bg-[var(--wd-status-warn)]/[0.04]',
    icon: 'warning',
  },
  info: {
    label: 'Info',
    color: 'var(--wd-status-info)',
    stripe: 'border-l-[var(--wd-status-info)]',
    rowBg: 'bg-[var(--wd-status-info)]/[0.03]',
    icon: 'info',
  },
  log: {
    label: 'Log',
    color: 'var(--wd-text-muted)',
    stripe: 'border-l-[var(--wd-border-strong)]',
    rowBg: 'bg-transparent',
    icon: 'console',
  },
};

function formatEntryLine(entry: ConsoleSignalEntry): string {
  const base = `[${LEVEL_META[entry.level].label.toUpperCase()}] ${entry.source} — ${entry.message}`;
  return entry.detail ? `${base}\n${entry.detail}` : base;
}

function ConsoleView({ report }: ModuleContextProps) {
  const [filter, setFilter] = useState<ConsoleFilter>('all');
  const [query, setQuery] = useState('');
  const [cleared, setCleared] = useState(false);
  const [showLiveCdp, setShowLiveCdp] = useState(false);
  const [cdpPort, setCdpPort] = useState('9222');
  const [browserKind, setBrowserKind] = useState<'edge' | 'chrome' | 'brave'>('edge');

  const visibleBase = useMemo(() => {
    if (cleared) return [];
    return report?.consoleEntries ?? [];
  }, [report, cleared]);

  const counts = useMemo(() => {
    return {
      all: visibleBase.length,
      error: visibleBase.filter((e) => e.level === 'error').length,
      warn: visibleBase.filter((e) => e.level === 'warn').length,
      info: visibleBase.filter((e) => e.level === 'info').length,
      log: visibleBase.filter((e) => e.level === 'log').length,
    };
  }, [visibleBase]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleBase.filter((e) => {
      if (filter !== 'all' && e.level !== filter) return false;
      if (!q) return true;
      return (
        e.message.toLowerCase().includes(q) ||
        e.source.toLowerCase().includes(q) ||
        e.detail.toLowerCase().includes(q)
      );
    });
  }, [visibleBase, filter, query]);

  if (!report) return null;

  const safePort = (() => {
    const n = Number.parseInt(cdpPort, 10);
    return Number.isInteger(n) && n >= 1 && n <= 65535 ? n : 9222;
  })();

  const executable =
    browserKind === 'edge' ? 'msedge.exe' : browserKind === 'chrome' ? 'chrome.exe' : 'brave.exe';
  const cdpLaunchCmd = `${executable} --remote-debugging-port=${safePort} ${report.finalUrl}`;
  const allCopyText = rows.map(formatEntryLine).join('\n\n');

  return (
    <div className="space-y-4">
      <PanelHeader
        title="Console"
        subtitle="Runtime checks and console messages. Select any text or copy rows directly."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchField value={query} onChange={setQuery} placeholder="Filter messages..." />
            <CopyButton
              text={allCopyText}
              label="Copy all"
              variant="secondary"
              size="sm"
              disabled={rows.length === 0}
            />
            {cleared ? (
              <Button size="sm" variant="secondary" onClick={() => setCleared(false)}>
                Restore
              </Button>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setCleared(true)}
                disabled={visibleBase.length === 0}
              >
                Clear
              </Button>
            )}
            <Button
              size="sm"
              variant={showLiveCdp ? 'primary' : 'ghost'}
              onClick={() => setShowLiveCdp((v) => !v)}
              title="Connect to Edge, Chrome, or Brave for live console output"
            >
              <Icon name="external-link" size="xs" />
              <span>Live CDP</span>
            </Button>
          </div>
        }
      />

      <FilterTabs
        ariaLabel="Console message level filter"
        value={filter}
        onChange={(next) => setFilter(next as ConsoleFilter)}
        options={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'error', label: 'Errors', count: counts.error },
          { id: 'warn', label: 'Warnings', count: counts.warn },
          { id: 'info', label: 'Info', count: counts.info },
          { id: 'log', label: 'Logs', count: counts.log },
        ]}
      />

      {showLiveCdp && (
        <div className="space-y-3 rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] p-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <h3 className="text-[12.5px] font-semibold text-[var(--wd-text-primary)]">
                Connect Live Browser Console
              </h3>
              <p className="text-[12px] text-[var(--wd-text-secondary)]">
                Launch your browser with a local debug port, then press Attach CDP in the toolbar for live logs and JS evaluation.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={browserKind}
                onChange={(e) => setBrowserKind(e.target.value as 'edge' | 'chrome' | 'brave')}
                aria-label="Browser"
                className="wd-focus h-[30px] rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-canvas)] px-2 text-[12px] text-[var(--wd-text-primary)]"
              >
                <option value="edge">Edge</option>
                <option value="chrome">Chrome</option>
                <option value="brave">Brave</option>
              </select>
              <input
                type="text"
                inputMode="numeric"
                value={cdpPort}
                onChange={(e) => setCdpPort(e.target.value.replace(/\D/g, '').slice(0, 5))}
                aria-label="Debug port"
                placeholder="9222"
                className="wd-focus wd-mono h-[30px] w-20 rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-canvas)] px-2 text-[12px] text-[var(--wd-text-primary)]"
              />
            </div>
          </div>
          <CodeViewer
            code={cdpLaunchCmd}
            filename={`Launch ${browserKind} on port ${safePort}`}
            maxHeightClass="max-h-[96px]"
          />
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] py-10 text-center text-[13px] text-[var(--wd-text-muted)]">
          {cleared
            ? 'Console cleared. Click Restore to show messages again.'
            : 'No console messages match the current filter.'}
        </div>
      ) : (
        <div className="divide-y divide-[var(--wd-border-subtle)] overflow-hidden rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-canvas)]">
          {rows.map((entry, idx) => {
            const meta = LEVEL_META[entry.level];
            const copyLine = formatEntryLine(entry);
            return (
              <div
                key={`${entry.level}-${entry.source}-${idx}`}
                className={`group flex items-start gap-3 border-l-[3px] px-3 py-2.5 transition-colors hover:bg-[var(--wd-bg-surface-alt)]/60 ${meta.stripe} ${meta.rowBg}`}
              >
                <span className="mt-0.5 shrink-0" style={{ color: meta.color }} title={meta.label}>
                  <Icon name={meta.icon} size="sm" />
                </span>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span
                      className="text-[11px] font-semibold tracking-wide uppercase"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </span>
                    <p className="wd-selectable min-w-0 flex-1 break-words text-[12.5px] font-medium leading-snug text-[var(--wd-text-primary)]">
                      {entry.message}
                    </p>
                  </div>
                  {entry.detail && (
                    <p className="wd-mono wd-selectable break-words text-[11.5px] leading-relaxed text-[var(--wd-text-secondary)]">
                      {entry.detail}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2 pt-0.5">
                  <span className="wd-mono wd-selectable hidden text-[11px] text-[var(--wd-text-muted)] sm:inline">
                    {entry.source}
                  </span>
                  <div className="sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <CopyButton
                      text={copyLine}
                      ariaLabel={`Copy ${meta.label.toLowerCase()} message`}
                      title="Copy message"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const consoleModule: SimulatorModule = {
  id: 'console',
  label: 'Console',
  group: 'Inspector',
  description: 'Clean, searchable console logs with Error, Warning, Info, and Log levels plus copy and text selection.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.consoleEntries.length) : ''),
  render: (props) => <ConsoleView {...props} />,
};
