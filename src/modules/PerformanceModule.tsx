import { formatBytes, formatMs } from '../core/format';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { KeyValueList, PanelHeader } from '../components/ui';

function PerformanceView({ report }: ModuleContextProps) {
  if (!report) return null;

  const totalBar = Math.max(report.totalMs, 1);
  const ttfbPercent = Math.min(100, Math.max(4, Math.round((report.ttfbMs / totalBar) * 100)));
  const downloadMs = Math.max(0, report.totalMs - report.ttfbMs);
  const downloadPercent = Math.max(0, 100 - ttfbPercent);

  const scriptCount = report.assets.filter((a) => a.kind === 'Script').length;
  const cssCount = report.assets.filter((a) => a.kind === 'Stylesheet').length;
  const imgCount = report.assets.filter((a) => a.kind === 'Image').length;

  const rows = [
    { key: 'Time to First Byte (TTFB)', value: formatMs(report.ttfbMs), note: report.ttfbMs < 400 ? 'Fast' : 'Needs tuning' },
    { key: 'Body Download Time', value: formatMs(downloadMs), note: 'Transfer' },
    { key: 'Total Round-Trip', value: formatMs(report.totalMs), note: `${report.redirectChain.length} redirect(s)` },
    { key: 'HTML Transfer Size', value: `${formatBytes(report.transferBytes)} (${report.transferBytes.toLocaleString()} B)`, note: 'Document' },
    { key: 'Content Encoding', value: report.contentEncoding, note: report.contentEncoding === 'none' ? 'Uncompressed' : 'Compressed' },
    { key: 'DOM Element Count', value: report.domElementCount.toLocaleString(), note: report.domElementCount < 1500 ? 'Healthy' : 'Heavy' },
    { key: 'Blocking Scripts in <head>', value: String(report.blockingScripts), note: report.blockingScripts === 0 ? 'Optimal' : 'Check defer' },
    { key: 'External Scripts', value: String(scriptCount), note: 'JS' },
    { key: 'External Stylesheets', value: String(cssCount), note: 'CSS' },
    { key: 'Images Referenced', value: String(imgCount), note: 'Media' },
  ];

  return (
    <div className="space-y-6">
      <PanelHeader
        title="Performance Breakdown"
        subtitle="Response timing, payload size, compression, and DOM weight."
      />

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--wd-text-secondary)]">
          <span>Timing Waterfall</span>
          <span className="wd-mono wd-selectable">
            TTFB {formatMs(report.ttfbMs)} · Body {formatMs(downloadMs)} · Total {formatMs(report.totalMs)}
          </span>
        </div>
        <div className="flex h-3 w-full overflow-hidden rounded-[var(--wd-radius-sm)] bg-[var(--wd-bg-surface-alt)]">
          <div
            className="h-full bg-[var(--wd-accent)] transition-all duration-300"
            style={{ width: `${ttfbPercent}%` }}
            title={`TTFB: ${formatMs(report.ttfbMs)}`}
          />
          <div
            className="h-full bg-[var(--wd-status-info)] opacity-75 transition-all duration-300"
            style={{ width: `${downloadPercent}%` }}
            title={`Body transfer: ${formatMs(downloadMs)}`}
          />
        </div>
        <div className="flex items-center gap-4 text-xs text-[var(--wd-text-muted)]">
          <span>Waiting (TTFB): {ttfbPercent}%</span>
          <span>Download: {downloadPercent}%</span>
        </div>
      </div>

      <KeyValueList rows={rows} showCopyAll />
    </div>
  );
}

export const performanceModule: SimulatorModule = {
  id: 'performance',
  label: 'Performance',
  group: 'Inspector',
  description: 'Timing waterfall, payload weight, compression, and blocking resources.',
  requiresReport: true,
  getCount: (report) => (report ? `${report.ttfbMs}ms` : ''),
  render: (props) => <PerformanceView {...props} />,
};
