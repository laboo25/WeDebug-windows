import { useMemo, useState } from 'react';
import { Button, CodeViewer, FilterTabs, Icon, PanelHeader, SearchField, SeverityLabel } from '../components/ui';
import type { ModuleContextProps, Severity, SimulatorModule } from '../core/types';

function ConsoleView({ report }: ModuleContextProps) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [cleared, setCleared] = useState(false);
  const [cdpPort, setCdpPort] = useState('9222');
  const [browserKind, setBrowserKind] = useState<'edge' | 'chrome' | 'brave'>('edge');
  const [copied, setCopied] = useState(false);

  const visibleBase = useMemo(() => {
    if (cleared) return [];
    return report?.consoleEntries ?? [];
  }, [report, cleared]);

  const counts = useMemo(() => {
    return {
      all: visibleBase.length,
      error: visibleBase.filter((e) => e.level === 'error').length,
      warn: visibleBase.filter((e) => e.level === 'warn').length,
      info: visibleBase.filter((e) => e.level === 'info' || e.level === 'log').length,
    };
  }, [visibleBase]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleBase.filter((e) => {
      if (filter === 'error' && e.level !== 'error') return false;
      if (filter === 'warn' && e.level !== 'warn') return false;
      if (filter === 'info' && e.level !== 'info' && e.level !== 'log') return false;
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

  const mapSeverity = (level: 'error' | 'warn' | 'info' | 'log'): Severity =>
    level === 'log' ? 'info' : level;

  const handleCopyAll = async () => {
    const payload = rows
      .map((e) => `[${e.level.toUpperCase()}] [${e.source}] ${e.message}${e.detail ? `\n  ${e.detail}` : ''}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(payload || '(no console entries)');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="space-y-5">
      <PanelHeader
        title="Console"
        subtitle="Static script & runtime signals (0 MB bundled engine). Native Windows app adds live CDP logs & JS Evaluate."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchField value={query} onChange={setQuery} placeholder="Filter logs or source..." />
            <Button size="sm" variant="secondary" onClick={() => void handleCopyAll()} disabled={rows.length === 0}>
              <Icon name={copied ? 'check' : 'copy'} size="xs" />
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </Button>
            {cleared ? (
              <Button size="sm" variant="secondary" onClick={() => setCleared(false)}>
                Restore
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => setCleared(true)} disabled={visibleBase.length === 0}>
                Clear
              </Button>
            )}
          </div>
        }
      />

      <FilterTabs
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'error', label: 'Errors', count: counts.error },
          { id: 'warn', label: 'Warnings', count: counts.warn },
          { id: 'info', label: 'Info / Logs', count: counts.info },
        ]}
      />

      {rows.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-[var(--wd-text-muted)]">
          {cleared
            ? 'Console view cleared. Click Restore to show static inspection signals again.'
            : 'No console signals match the active filter.'}
        </p>
      ) : (
        <div className="divide-y divide-[var(--wd-border-subtle)] border-y border-[var(--wd-border-subtle)]">
          {rows.map((entry, idx) => (
            <div
              key={`${entry.source}-${idx}`}
              className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[100px_130px_1fr] sm:items-start sm:gap-4"
            >
              <SeverityLabel severity={mapSeverity(entry.level)} />
              <span className="wd-mono text-[11.5px] text-[var(--wd-text-muted)]">{entry.source}</span>
              <div className="min-w-0 space-y-0.5">
                <p className="text-[12.5px] font-medium text-[var(--wd-text-primary)]">{entry.message}</p>
                {entry.detail && (
                  <p className="wd-mono break-all text-[11.5px] text-[var(--wd-text-secondary)]">{entry.detail}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3 border-t border-[var(--wd-border-subtle)] pt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-0.5">
            <h3 className="text-[13px] font-semibold text-[var(--wd-text-primary)]">
              Live Console &amp; Evaluate via Loopback CDP (Windows App)
            </h3>
            <p className="text-[12px] text-[var(--wd-text-secondary)]">
              `wedebug-native/` captures live `Runtime.consoleAPICalled`, `Log.entryAdded` (CORS/CSP/network errors), uncaught exceptions, and interactive JS evaluation on your own local browser tab.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={browserKind}
              onChange={(e) => setBrowserKind(e.target.value as 'edge' | 'chrome' | 'brave')}
              aria-label="Browser executable"
              className="wd-focus h-8 rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-2 text-[11.5px] text-[var(--wd-text-primary)]"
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
              aria-label="CDP port"
              placeholder="9222"
              className="wd-focus wd-mono h-8 w-20 rounded-[var(--wd-radius-sm)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] px-2 text-[11.5px] text-[var(--wd-text-primary)]"
            />
          </div>
        </div>
        <CodeViewer code={cdpLaunchCmd} filename={`Launch ${browserKind} with CDP on port ${safePort}`} />
      </div>
    </div>
  );
}

export const consoleModule: SimulatorModule = {
  id: 'console',
  label: 'Console',
  group: 'Inspector',
  description: 'Searchable static console checks, log export/clear, and live CDP launch builder.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.consoleEntries.length) : ''),
  render: (props) => <ConsoleView {...props} />,
};
