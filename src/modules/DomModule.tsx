import { useMemo, useState } from 'react';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { FilterTabs, KeyValueList, PanelHeader, SearchField } from '../components/ui';

type DomTab = 'meta' | 'headings' | 'tags';

function DomView({ report }: ModuleContextProps) {
  const [tab, setTab] = useState<DomTab>('meta');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    if (!report) return [];
    const q = query.trim().toLowerCase();
    if (tab === 'meta') {
      return report.metaTags.filter(
        (m) => !q || m.key.toLowerCase().includes(q) || m.value.toLowerCase().includes(q),
      );
    }
    if (tab === 'headings') {
      return report.headings
        .filter((h) => !q || h.level.toLowerCase().includes(q) || h.text.toLowerCase().includes(q))
        .map((h) => ({ key: h.level, value: h.text, note: 'Heading' }));
    }
    return report.tagBreakdown
      .filter((t) => !q || t.tag.toLowerCase().includes(q))
      .map((t) => ({
        key: `<${t.tag}>`,
        value: `${t.count} element${t.count === 1 ? '' : 's'}`,
        note: `${Math.round((t.count / Math.max(report.domElementCount, 1)) * 100)}%`,
      }));
  }, [report, tab, query]);

  if (!report) return null;

  return (
    <div className="space-y-5">
      <PanelHeader
        title="DOM & Metadata"
        subtitle={`${report.domElementCount.toLocaleString()} total elements parsed`}
        actions={
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Filter tags, meta, or headings..."
            ariaLabel="Filter DOM entries"
          />
        }
      />

      <FilterTabs
        ariaLabel="DOM section filter"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'meta', label: 'Meta Tags', count: report.metaTags.length },
          { id: 'headings', label: 'Heading Outline', count: report.headings.length },
          { id: 'tags', label: 'Tag Frequency', count: report.tagBreakdown.length },
        ]}
      />

      <KeyValueList
        rows={rows}
        monoValues={tab === 'meta'}
        emptyMessage="No DOM entries match the current filter."
      />
    </div>
  );
}

export const domModule: SimulatorModule = {
  id: 'dom',
  label: 'DOM & Meta',
  group: 'Inspector',
  description: 'Meta tags, heading outline, and tag distribution.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.domElementCount) : ''),
  render: (props) => <DomView {...props} />,
};
