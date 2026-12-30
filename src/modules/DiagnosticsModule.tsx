import { useMemo, useState } from 'react';
import type { DiagnosticEntry, ModuleContextProps, Severity, SimulatorModule } from '../core/types';
import { CopyButton, FilterTabs, PanelHeader, SearchField, SeverityLabel } from '../components/ui';

type SeverityFilter = 'all' | Severity;

const STRIPE_MAP: Record<Severity, string> = {
  error: 'border-l-[var(--wd-status-error)] bg-[var(--wd-status-error)]/[0.04]',
  warn: 'border-l-[var(--wd-status-warn)] bg-[var(--wd-status-warn)]/[0.04]',
  info: 'border-l-[var(--wd-status-info)] bg-[var(--wd-status-info)]/[0.03]',
  pass: 'border-l-[var(--wd-status-ok)] bg-transparent',
};

function formatDiagnosticLine(item: DiagnosticEntry): string {
  const head = `[${item.severity.toUpperCase()}] [${item.category}] ${item.message}`;
  return item.detail ? `${head}\n${item.detail}` : head;
}

function DiagnosticsView({ report }: ModuleContextProps) {
  const [filter, setFilter] = useState<SeverityFilter>('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      all: report?.diagnostics.length ?? 0,
      error: 0,
      warn: 0,
      info: 0,
      pass: 0,
    };
    for (const d of report?.diagnostics ?? []) {
      map[d.severity] = (map[d.severity] || 0) + 1;
    }
    return map;
  }, [report]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (report?.diagnostics ?? []).filter((d) => {
      if (filter !== 'all' && d.severity !== filter) return false;
      if (!q) return true;
      return (
        d.message.toLowerCase().includes(q) ||
        d.detail.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q)
      );
    });
  }, [report, filter, query]);

  if (!report) return null;

  const copyAllText = filtered.map(formatDiagnosticLine).join('\n\n');

  return (
    <div className="space-y-4">
      <PanelHeader
        title="Diagnostics"
        subtitle="Security, accessibility, SEO, and performance checks. Select text or copy any finding."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SearchField value={query} onChange={setQuery} placeholder="Filter findings..." />
            <CopyButton
              text={copyAllText}
              label="Copy all"
              variant="secondary"
              size="sm"
              disabled={filtered.length === 0}
            />
          </div>
        }
      />

      <FilterTabs
        ariaLabel="Diagnostic severity filter"
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'error', label: 'Errors', count: counts.error },
          { id: 'warn', label: 'Warnings', count: counts.warn },
          { id: 'info', label: 'Info', count: counts.info },
          { id: 'pass', label: 'Passed', count: counts.pass },
        ]}
      />

      {!filtered.length ? (
        <div className="rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] py-10 text-center text-[13px] text-[var(--wd-text-muted)]">
          No diagnostic items match the current filter.
        </div>
      ) : (
        <div className="divide-y divide-[var(--wd-border-subtle)] overflow-hidden rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-canvas)]">
          {filtered.map((item, idx) => (
            <div
              key={`${item.code}-${idx}`}
              className={`group flex flex-col gap-2 border-l-[3px] px-3 py-2.5 transition-colors hover:bg-[var(--wd-bg-surface-alt)]/60 sm:flex-row sm:items-start sm:gap-3.5 ${STRIPE_MAP[item.severity]}`}
            >
              <div className="w-[84px] shrink-0 pt-0.5">
                <SeverityLabel severity={item.severity} />
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="wd-selectable text-[12.5px] font-medium leading-snug text-[var(--wd-text-primary)]">
                  {item.message}
                </div>
                {item.detail && (
                  <div className="wd-mono wd-selectable break-words text-[11.5px] leading-relaxed text-[var(--wd-text-secondary)]">
                    {item.detail}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2 pt-0.5">
                <span className="wd-selectable text-[11px] text-[var(--wd-text-muted)]">
                  {item.category}
                </span>
                <div className="sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  <CopyButton
                    text={formatDiagnosticLine(item)}
                    ariaLabel={`Copy ${item.message}`}
                    title="Copy finding"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export const diagnosticsModule: SimulatorModule = {
  id: 'diagnostics',
  label: 'Diagnostics',
  group: 'Inspector',
  description: 'Security headers, accessibility, and SEO checks with search, selection, and copy.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.issueCount) : ''),
  render: (props) => <DiagnosticsView {...props} />,
};
