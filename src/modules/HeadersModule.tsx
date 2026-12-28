import { useMemo, useState } from 'react';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { FilterTabs, KeyValueList, PanelHeader, SearchField } from '../components/ui';

type HeaderFilter = 'all' | 'Security' | 'Caching' | 'Payload' | 'General';

function HeadersView({ report }: ModuleContextProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<HeaderFilter>('all');

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: report?.headers.length ?? 0 };
    for (const h of report?.headers ?? []) {
      map[h.note] = (map[h.note] || 0) + 1;
    }
    return map;
  }, [report]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (report?.headers ?? []).filter((h) => {
      if (category !== 'all' && h.note !== category) return false;
      if (!q) return true;
      return h.key.toLowerCase().includes(q) || h.value.toLowerCase().includes(q);
    });
  }, [report, query, category]);

  if (!report) return null;

  return (
    <div className="space-y-5">
      <PanelHeader
        title="HTTP Response Headers"
        subtitle={`${report.headers.length} headers returned by ${report.finalUrl}`}
        actions={
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Filter header name or value..."
            ariaLabel="Filter HTTP headers"
          />
        }
      />

      <FilterTabs
        ariaLabel="Header category filter"
        value={category}
        onChange={setCategory}
        options={[
          { id: 'all', label: 'All', count: counts.all || 0 },
          { id: 'Security', label: 'Security', count: counts.Security || 0 },
          { id: 'Caching', label: 'Caching', count: counts.Caching || 0 },
          { id: 'Payload', label: 'Payload', count: counts.Payload || 0 },
          { id: 'General', label: 'General', count: counts.General || 0 },
        ]}
      />

      <KeyValueList rows={filtered} emptyMessage="No headers match the current filter." />
    </div>
  );
}

export const headersModule: SimulatorModule = {
  id: 'headers',
  label: 'Headers',
  group: 'Inspector',
  description: 'Raw HTTP response headers grouped by role.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.headers.length) : ''),
  render: (props) => <HeadersView {...props} />,
};
