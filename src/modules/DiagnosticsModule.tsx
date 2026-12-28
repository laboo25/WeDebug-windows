import { useMemo, useState } from 'react';
import type { ModuleContextProps, Severity, SimulatorModule } from '../core/types';
import { FilterTabs, PanelHeader, SeverityLabel } from '../components/ui';

type SeverityFilter = 'all' | Severity;

function DiagnosticsView({ report }: ModuleContextProps) {
  const [filter, setFilter] = useState<SeverityFilter>('all');

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: report?.diagnostics.length ?? 0, error: 0, warn: 0, info: 0, pass: 0 };
    for (const d of report?.diagnostics ?? []) {
      map[d.severity] = (map[d.severity] || 0) + 1;
    }
    return map;
  }, [report]);

  const filtered = useMemo(() => {
    return (report?.diagnostics ?? []).filter((d) => filter === 'all' || d.severity === filter);
  }, [report, filter]);

  if (!report) return null;

  return (
    <div className="space-y-5">
      <PanelHeader
        title="Diagnostics & Security Audit"
        subtitle="Automated checks covering transport security, headers, accessibility, SEO, and performance."
      />

      <FilterTabs
        ariaLabel="Diagnostic severity filter"
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'error', label: 'Error', count: counts.error },
          { id: 'warn', label: 'Warning', count: counts.warn },
          { id: 'info', label: 'Info', count: counts.info },
          { id: 'pass', label: 'Pass', count: counts.pass },
        ]}
      />

      {!filtered.length ? (
        <p className="py-8 text-center text-sm text-[var(--wd-text-muted)]">
          No diagnostic items match this filter.
        </p>
      ) : (
        <div className="divide-y divide-[var(--wd-border-subtle)]">
          {filtered.map((item, idx) => (
            <div
              key={`${item.code}-${idx}`}
              className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[88px_1fr_auto] sm:items-start sm:gap-4"
            >
              <div className="pt-0.5">
                <SeverityLabel severity={item.severity} />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-sm font-medium text-[var(--wd-text-primary)]">
                  {item.message}
                </div>
                <div className="wd-mono break-words text-xs text-[var(--wd-text-secondary)]">
                  {item.detail}
                </div>
              </div>
              <div className="shrink-0 text-xs text-[var(--wd-text-muted)] sm:text-right">
                {item.category}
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
  description: 'Security headers, accessibility, and SEO checks.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.issueCount) : ''),
  render: (props) => <DiagnosticsView {...props} />,
};
