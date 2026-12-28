import type { InspectionReport, SimulatorModule } from '../../core/types';
import { moduleRegistry } from '../../registry/moduleRegistry';

export interface DevToolsTabsProps {
  activeModuleId: string;
  onSelectModule: (id: string) => void;
  report: InspectionReport | null;
}

export function DevToolsTabs({ activeModuleId, onSelectModule, report }: DevToolsTabsProps) {
  const inspectorModules = moduleRegistry.getByGroup('Inspector');
  const projectModules = moduleRegistry.getByGroup('Project');

  const renderTab = (mod: SimulatorModule) => {
    const active = mod.id === activeModuleId;
    const count = mod.getCount ? mod.getCount(report) : '';
    return (
      <button
        key={mod.id}
        type="button"
        role="tab"
        aria-selected={active}
        title={mod.description}
        onClick={() => onSelectModule(mod.id)}
        className={`wd-focus relative inline-flex h-[var(--wd-devtabs-height)] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[12px] transition-colors duration-150 ${
          active
            ? 'font-semibold text-[var(--wd-text-primary)]'
            : 'font-medium text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-hover)]/50 hover:text-[var(--wd-text-primary)]'
        }`}
      >
        <span>{mod.label}</span>
        {count && (
          <span
            className={`wd-mono text-[10.5px] font-medium ${
              mod.id === 'diagnostics' && report && report.issueCount > 0
                ? 'text-[var(--wd-status-error)]'
                : 'font-normal text-[var(--wd-text-muted)]'
            }`}
          >
            {count}
          </span>
        )}
        {active && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 bottom-0 left-1.5 h-[2px] rounded-t-full bg-[var(--wd-accent)]"
          />
        )}
      </button>
    );
  };

  return (
    <div
      role="tablist"
      aria-label="Debugger inspector panels"
      className="flex h-[var(--wd-devtabs-height)] shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="flex min-w-0 items-center">
        {inspectorModules.map(renderTab)}
      </div>

      <div className="flex shrink-0 items-center">
        <span className="mx-1 h-4 w-px shrink-0 bg-[var(--wd-border-subtle)]" aria-hidden="true" />
        {projectModules.map(renderTab)}
      </div>
    </div>
  );
}
