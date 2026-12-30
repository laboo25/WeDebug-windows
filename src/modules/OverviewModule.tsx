import { formatBytes, formatMs, formatTime } from '../core/format';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { CodeViewer, KeyValueList, PanelHeader } from '../components/ui';

function OverviewView({ report }: ModuleContextProps) {
  if (!report) return null;

  const summaryRows = [
    { key: 'Requested URL', value: report.requestedUrl, note: 'Input' },
    { key: 'Final URL', value: report.finalUrl, note: `${report.redirectChain.length} redirect(s)` },
    { key: 'HTTP Status', value: `${report.statusCode} ${report.statusText}`, note: report.source === 'live' ? 'Live' : 'Snapshot' },
    { key: 'Content-Type', value: report.contentType, note: 'MIME' },
    { key: 'Content-Encoding', value: report.contentEncoding, note: 'Compression' },
    { key: 'Document Language', value: report.lang || '(Unspecified)', note: 'html[lang]' },
    { key: 'Meta Description', value: report.metaDescription || '(Not declared)', note: 'SEO' },
    { key: 'Transfer Size', value: `${formatBytes(report.transferBytes)}${report.truncated ? ' (capped at 2 MB)' : ''}`, note: formatMs(report.totalMs) },
    { key: 'Inspected At', value: formatTime(report.inspectedAt), note: `v${report.appVersion}` },
  ];

  return (
    <div className="space-y-6">
      <PanelHeader
        title={report.pageTitle || 'Document Overview'}
        subtitle={report.finalUrl}
      />

      <KeyValueList rows={summaryRows} monoValues={false} showCopyAll />

      {report.redirectChain.length > 0 && (
        <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
          <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">Redirect Chain</h3>
          <KeyValueList
            showCopyAll
            rows={report.redirectChain.map((hop, idx) => ({
              key: `Hop ${idx + 1}`,
              value: hop.url,
              note: `HTTP ${hop.status}`,
            }))}
          />
        </section>
      )}

      {report.htmlSnippet && (
        <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
          <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">HTML Source Preview</h3>
          <CodeViewer code={report.htmlSnippet} filename="document.html (first 120 lines)" maxHeightClass="max-h-72" />
        </section>
      )}
    </div>
  );
}

export const overviewModule: SimulatorModule = {
  id: 'overview',
  label: 'Overview',
  group: 'Inspector',
  description: 'Document summary, redirect path, and initial HTML preview.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.statusCode) : ''),
  render: (props) => <OverviewView {...props} />,
};
