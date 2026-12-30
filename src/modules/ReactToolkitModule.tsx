import { formatBytes } from '../core/format';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { KeyValueList, PanelHeader } from '../components/ui';

function ReactToolkitView({ report }: ModuleContextProps) {
  if (!report) return null;
  const rt = report.reactToolkit;

  const overviewRows = [
    { key: 'Rendering Mode', value: rt.renderingMode, note: 'Heuristic' },
    { key: 'Mount Roots', value: rt.mountRoots.length ? rt.mountRoots.join(', ') : 'No standard SPA root id found', note: 'DOM' },
    { key: 'Inline <script> Blocks', value: `${rt.inlineScriptCount} (${formatBytes(rt.inlineScriptBytes)})`, note: 'Hydration' },
    { key: 'ES Module Scripts', value: String(rt.moduleScriptCount), note: 'type=module' },
    { key: 'Preload Hints', value: String(rt.preloadCount), note: 'modulepreload' },
  ];

  const frameworkRows = rt.detectedFrameworks.map((fw) => ({
    key: fw.name,
    value: fw.evidence,
    note: fw.category,
  }));

  return (
    <div className="space-y-6">
      <PanelHeader
        title="React Toolkit"
        subtitle="Framework detection covering React, Next.js, Remix, Vue, Nuxt, Svelte, Angular, Astro, and Vite."
      />

      <KeyValueList rows={overviewRows} monoValues={false} showCopyAll />

      <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
        <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
          Detected Frontend Stack ({frameworkRows.length})
        </h3>
        <KeyValueList
          rows={frameworkRows}
          monoValues={false}
          showCopyAll
          emptyMessage="No client framework signatures detected. Target appears to be static HTML or server-rendered markup."
        />
      </section>
    </div>
  );
}

export const reactToolkitModule: SimulatorModule = {
  id: 'react-toolkit',
  label: 'React Toolkit',
  group: 'Inspector',
  description: 'React, Next.js, Vue, Svelte, Angular, Astro, and Vite signals.',
  requiresReport: true,
  getCount: (report) => (report ? String(report.reactToolkit.detectedFrameworks.length) : ''),
  render: (props) => <ReactToolkitView {...props} />,
};
