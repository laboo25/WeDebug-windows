import type { InspectionReport, ModuleGroup, SimulatorModule } from '../../core/types';
import { APP_INFO } from '../../core/version';
import { moduleRegistry } from '../../registry/moduleRegistry';
import { Icon } from '../ui';

export interface SidebarProps {
  activeModuleId: string;
  onSelectModule: (id: string) => void;
  report: InspectionReport | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const GROUPS: Array<{ key: ModuleGroup; heading: string }> = [
  { key: 'Inspector', heading: 'Inspector' },
  { key: 'Project', heading: 'Workspace' },
];

function SidebarContent({
  activeModuleId,
  onSelectModule,
  report,
  onCloseMobile,
}: Omit<SidebarProps, 'mobileOpen'>) {
  const renderModuleButton = (mod: SimulatorModule) => {
    const active = mod.id === activeModuleId;
    const count = mod.getCount ? mod.getCount(report) : '';
    return (
      <button
        key={mod.id}
        type="button"
        onClick={() => {
          onSelectModule(mod.id);
          onCloseMobile();
        }}
        className={`wd-focus flex h-8 w-full items-center justify-between gap-2 rounded-[var(--wd-radius-md)] px-2.5 text-left text-[13px] transition-colors duration-150 ${
          active
            ? 'bg-[var(--wd-bg-surface-alt)] font-medium text-[var(--wd-text-primary)]'
            : 'text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-surface-alt)]/60 hover:text-[var(--wd-text-primary)]'
        }`}
      >
        <span className="truncate whitespace-nowrap">{mod.label}</span>
        {count && (
          <span className="wd-mono shrink-0 text-[11px] text-[var(--wd-text-muted)]">
            {count}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[var(--wd-topbar-height)] items-center justify-between border-b border-[var(--wd-border-subtle)] px-4 lg:hidden">
        <span className="text-[14px] font-semibold tracking-tight text-[var(--wd-text-primary)]">
          WeDebug
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close modules menu"
          className="wd-focus rounded-[var(--wd-radius-sm)] p-1.5 text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-surface-alt)]"
        >
          <Icon name="close" size="md" />
        </button>
      </div>

      <nav aria-label="WeDebug modules" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {GROUPS.map((group) => {
          const items = moduleRegistry.getByGroup(group.key);
          return (
            <div key={group.key} className="space-y-0.5">
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[var(--wd-text-muted)]">
                {group.heading}
              </div>
              {items.map(renderModuleButton)}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[var(--wd-border-subtle)] px-5 py-3.5 text-[11px]">
        <div className="wd-mono text-[var(--wd-text-secondary)]">v{APP_INFO.fullVersion}</div>
        <div className="mt-0.5 text-[var(--wd-text-muted)]">
          {APP_INFO.mainStack} · {APP_INFO.license}
        </div>
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  return (
    <>
      <aside className="hidden w-[var(--wd-sidebar-width)] shrink-0 border-r border-[var(--wd-border-subtle)] bg-[var(--wd-bg-canvas)] lg:block">
        <SidebarContent
          activeModuleId={props.activeModuleId}
          onSelectModule={props.onSelectModule}
          report={props.report}
          onCloseMobile={props.onCloseMobile}
        />
      </aside>

      {props.mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            aria-label="Dismiss navigation drawer"
            onClick={props.onCloseMobile}
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <aside className="relative z-50 flex h-full w-[min(264px,82vw)] flex-col border-r border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)]">
            <SidebarContent
              activeModuleId={props.activeModuleId}
              onSelectModule={props.onSelectModule}
              report={props.report}
              onCloseMobile={props.onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
