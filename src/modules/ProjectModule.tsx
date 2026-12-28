import { ACCENT_PRESETS, APP_INFO } from '../core/version';
import type { ModuleContextProps, SimulatorModule } from '../core/types';
import { Button, KeyValueList, PanelHeader } from '../components/ui';

const BETA_PHASES = [
  { key: 'Phase 1 · React Toolkit', value: 'Detects React, Next.js, Remix, Vue, Nuxt, Svelte, Angular, Astro, Vite, SSR/CSR mode, and mount roots', note: 'Complete' },
  { key: 'Phase 2 · Redux Toolkit', value: 'Detects & safely parses preloaded/hydration JSON state with slice sizes and payload warnings', note: 'Complete' },
  { key: 'Phase 3 · Lightroom Tools', value: 'Media/image audit, dimensions, viewport meta, extracted hex palette, and font declarations', note: 'Complete' },
  { key: 'Phase 4 · Server & API', value: 'Origin runtimes, CDN/edge trace, CORS, redacted cookie flags, and live GET/HEAD/OPTIONS probe', note: 'Complete' },
  { key: 'Phase 5 · Version & UI', value: `Centralized CSS/Slint tokens, Remix Icon, responsive layout, synced v${APP_INFO.fullVersion} (${APP_INFO.windowsSetupExe} + ${APP_INFO.windowsPortableExe})`, note: 'Complete' },
];

const ARCHITECTURE_ROWS = [
  { key: 'Main Project', value: `${APP_INFO.mainFolder} (${APP_INFO.mainStack}, ${APP_INFO.license} License)`, note: 'Windows App' },
  { key: 'Current Version', value: `${APP_INFO.fullVersion} (major-update.new-feature.fix-bug)`, note: 'SemVer' },
  { key: 'Setup Installer', value: APP_INFO.windowsSetupExe, note: 'Inno Setup' },
  { key: 'Portable Binary', value: APP_INFO.windowsPortableExe, note: 'Standalone' },
  { key: 'Global Styles', value: 'wedebug-native/ui/styles/global.slint · src/styles/global.css', note: 'Centralized' },
  { key: 'Icon System', value: 'Remix Icon (icons.slint vector paths · remixicon CSS)', note: 'Apache-2.0' },
  { key: 'Roadmap Status', value: `Alpha complete · Beta (${APP_INFO.roadmapFile}) active & complete`, note: 'v0.2.0-beta' },
];

function ProjectView({ accent, onAccentChange, isDark, onToggleTheme }: ModuleContextProps) {
  return (
    <div className="space-y-7">
      <PanelHeader
        title="Theme Variables & Release Roadmap"
        subtitle="Centralized global styling tokens, version sync, and alpha-to-beta progression."
      />

      <section className="space-y-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
            Global Style Variables
          </h3>
          <p className="text-xs text-[var(--wd-text-secondary)]">
            Switch the centralized surface mode or accent token below to preview how one variable update restyles every reusable component.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onToggleTheme}>
            Mode: {isDark ? 'Dark' : 'Light'} (Switch)
          </Button>
          {ACCENT_PRESETS.map((preset) => {
            const active = accent === preset.id;
            return (
              <Button
                key={preset.id}
                variant={active ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onAccentChange(preset.id)}
              >
                <span
                  className="h-2.5 w-2.5 rounded-sm border border-black/15"
                  style={{ backgroundColor: preset.swatch }}
                  aria-hidden="true"
                />
                <span>{preset.label}</span>
              </Button>
            );
          })}
        </div>
      </section>

      <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
        <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
          Version & Architecture Summary
        </h3>
        <KeyValueList rows={ARCHITECTURE_ROWS} monoValues={false} />
      </section>

      <section className="space-y-2 border-t border-[var(--wd-border-subtle)] pt-5">
        <h3 className="text-sm font-semibold text-[var(--wd-text-primary)]">
          Beta Phases ({APP_INFO.roadmapFile})
        </h3>
        <KeyValueList rows={BETA_PHASES} monoValues={false} />
        <p className="pt-2 text-xs text-[var(--wd-text-secondary)]">
          All phases in <span className="wd-mono text-[var(--wd-text-primary)]">{APP_INFO.roadmapFile}</span> are complete for <span className="wd-mono text-[var(--wd-text-primary)]">v{APP_INFO.fullVersion}</span>.
        </p>
      </section>
    </div>
  );
}

export const projectModule: SimulatorModule = {
  id: 'project',
  label: 'Theme & Roadmap',
  group: 'Project',
  description: 'Centralized style variables, version metadata, and alpha roadmap status.',
  requiresReport: false,
  getCount: () => APP_INFO.version,
  render: (props) => <ProjectView {...props} />,
};
