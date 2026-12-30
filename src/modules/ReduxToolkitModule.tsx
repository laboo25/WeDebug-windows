import { useMemo, useState } from 'react';
import { formatBytes } from '../core/format';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { CodeViewer, CopyButton, KeyValueList, PanelHeader, SearchField, SeverityLabel } from '../components/ui';

function ReduxToolkitView({ report }: ModuleContextProps) {
  const [query, setQuery] = useState('');

  const filteredSlices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (report?.reduxToolkit.slices ?? []).filter(
      (s) => !q || s.key.toLowerCase().includes(q) || s.valueType.toLowerCase().includes(q),
    );
  }, [report, query]);

  if (!report) return null;
  const rx = report.reduxToolkit;

  const summaryRows = [
    { key: 'Serialized Source', value: rx.sourceLabel, note: 'State container' },
    { key: 'Payload Size', value: formatBytes(rx.totalBytes), note: `${rx.slices.length} top-level key(s)` },
    {
      key: 'Detected Markers',
      value: rx.detectedMarkers.length ? rx.detectedMarkers.join(', ') : 'None found in initial HTML',
      note: String(rx.detectedMarkers.length),
    },
  ];

  const sliceRows = filteredSlices.map((s) => ({
    key: s.key,
    value: `${s.valueType} · ${s.childCount} child key(s)`,
    note: formatBytes(s.sizeBytes),
  }));

  return (
    <div className="space-y-6">
      <PanelHeader
        title="Redux Toolkit & State"
        subtitle="Detects Redux, Next.js hydration payloads, Nuxt, Apollo, Zustand, Pinia, and serialized JSON stores."
        actions={
          rx.slices.length > 0 ? (
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder="Filter state slice..."
              ariaLabel="Filter state slices"
            />
          ) : undefined
        }
      />

      <KeyValueList rows={summaryRows} monoValues={false} showCopyAll />

      {rx.warnings.length > 0 && (
        <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
          <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">State Warnings</h3>
          <div className="divide-y divide-[var(--wd-border-subtle)] border-y border-[var(--wd-border-subtle)]">
            {rx.warnings.map((w, i) => (
              <div
                key={i}
                className="group flex items-start justify-between gap-3 px-2 py-2.5 transition-colors duration-100 hover:bg-[var(--wd-bg-surface-alt)]/70"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                  <SeverityLabel severity="warn" />
                  <span className="wd-selectable text-xs text-[var(--wd-text-primary)]">{w}</span>
                </div>
                <div className="shrink-0 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  <CopyButton text={w} ariaLabel="Copy state warning" title="Copy warning" />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
        <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
          Top-Level State Slices ({filteredSlices.length})
        </h3>
        <KeyValueList
          rows={sliceRows}
          showCopyAll
          emptyMessage="No serialized JSON state slices were embedded in this page."
        />
      </section>

      {rx.rawJsonPreview && (
        <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
          <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">State Snapshot JSON</h3>
          <CodeViewer code={rx.rawJsonPreview} filename={rx.sourceLabel} maxHeightClass="max-h-80" />
        </section>
      )}
    </div>
  );
}

export const reduxToolkitModule: SimulatorModule = {
  id: 'redux-toolkit',
  label: 'Redux Toolkit',
  group: 'Inspector',
  description: 'Preloaded Redux, hydration state slices, and JSON snapshot viewer.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.reduxToolkit.detectedMarkers.length) : ''),
  render: (props) => <ReduxToolkitView {...props} />,
};
