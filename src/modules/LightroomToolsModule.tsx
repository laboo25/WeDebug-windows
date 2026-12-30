import { useMemo, useState } from 'react';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { CopyButton, FilterTabs, KeyValueList, PanelHeader, SeverityLabel } from '../components/ui';

type LightroomTab = 'audit' | 'media' | 'design';

function LightroomToolsView({ report }: ModuleContextProps) {
  const [tab, setTab] = useState<LightroomTab>('audit');

  const imageRows = useMemo(() => {
    return (report?.lightroomTools.images ?? []).map((img) => ({
      key: `${img.format} · ${img.loading}`,
      value: img.url,
      note: `${img.hasAlt ? 'alt ok' : 'no alt'} · ${img.hasDimensions ? 'dims ok' : 'no dims'}`,
    }));
  }, [report]);

  if (!report) return null;
  const lt = report.lightroomTools;

  return (
    <div className="space-y-5">
      <PanelHeader
        title="Lightroom Tools & Media Audit"
        subtitle="Real rule-based visual, media, responsive viewport, typography, and color-token checks."
      />

      <FilterTabs
        ariaLabel="Lightroom tool section"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'audit', label: 'Audit Checks', count: lt.checks.length },
          { id: 'media', label: 'Media & Images', count: lt.images.length },
          { id: 'design', label: 'Color & Type', count: lt.extractedColors.length + lt.fontFamilies.length },
        ]}
      />

      {tab === 'audit' && (
        <div className="divide-y divide-[var(--wd-border-subtle)] border-y border-[var(--wd-border-subtle)]">
          {lt.checks.map((check, i) => (
            <div
              key={`${check.group}-${i}`}
              className="group grid grid-cols-1 gap-2 px-2 py-3 transition-colors duration-100 hover:bg-[var(--wd-bg-surface-alt)]/70 sm:grid-cols-[88px_1fr_auto_auto] sm:items-start sm:gap-4"
            >
              <SeverityLabel severity={check.severity} />
              <div className="min-w-0 space-y-0.5">
                <div className="wd-selectable text-[13px] font-medium text-[var(--wd-text-primary)]">{check.label}</div>
                <div className="wd-mono wd-selectable break-words text-[12px] text-[var(--wd-text-secondary)]">{check.detail}</div>
              </div>
              <div className="shrink-0 text-xs text-[var(--wd-text-muted)] sm:text-right">{check.group}</div>
              <div className="flex shrink-0 items-center justify-end sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                <CopyButton
                  text={`${check.label}: ${check.detail}`}
                  ariaLabel={`Copy ${check.label}`}
                  title="Copy finding"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'media' && (
        <KeyValueList
          rows={imageRows}
          showCopyAll
          emptyMessage="No <img> elements were found in the initial HTML document."
        />
      )}

      {tab === 'design' && (
        <div className="space-y-6">
          <KeyValueList
            rows={[
              { key: 'Viewport Meta', value: lt.viewportMeta || 'Not declared', note: 'Responsive' },
              { key: 'Color Scheme', value: lt.colorScheme || 'Not declared', note: 'Theme' },
              { key: 'Theme Color', value: lt.themeColor || 'Not declared', note: 'Browser Chrome' },
              {
                key: 'Font Families',
                value: lt.fontFamilies.length ? lt.fontFamilies.join(', ') : 'None declared inline',
                note: String(lt.fontFamilies.length),
              },
            ]}
            monoValues={false}
            showCopyAll
          />

          {lt.extractedColors.length > 0 && (
            <section className="space-y-3 border-t border-[var(--wd-border-subtle)] pt-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
                  Extracted Color Palette ({lt.extractedColors.length})
                </h3>
                <CopyButton
                  text={lt.extractedColors.join(', ')}
                  label="Copy palette"
                  variant="secondary"
                  size="sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                {lt.extractedColors.map((hex) => (
                  <div
                    key={hex}
                    className="group overflow-hidden rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)]"
                  >
                    <div className="h-10 w-full border-b border-[var(--wd-border-subtle)]" style={{ backgroundColor: hex }} />
                    <div className="flex items-center justify-between gap-1 px-1.5 py-1">
                      <span className="wd-code wd-selectable text-[11px] text-[var(--wd-text-primary)]">
                        {hex}
                      </span>
                      <CopyButton text={hex} ariaLabel={`Copy ${hex}`} title={`Copy ${hex}`} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export const lightroomToolsModule: SimulatorModule = {
  id: 'lightroom-tools',
  label: 'Lightroom Tools',
  group: 'Inspector',
  description: 'Media audit, image dimensions, responsive checks, palette & fonts.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.lightroomTools.images.length) : ''),
  render: (props) => <LightroomToolsView {...props} />,
};
