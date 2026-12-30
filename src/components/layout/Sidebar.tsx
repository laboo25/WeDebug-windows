import type { InspectionReport } from '../../core/types';
import { NAV_GROUPS, SIMULATOR_NAV_GROUP } from '../../registry/navGroups';
import { AppLogo, Icon } from '../ui';

const SIDEBAR_GROUPS = [...NAV_GROUPS, SIMULATOR_NAV_GROUP];

function getBadgeCount(id: string, report: InspectionReport | null): string | null {
  if (!report) return null;
  if (id === 'diagnostics' && report.issueCount > 0) return String(report.issueCount);
  if (id === 'console' && report.consoleEntries.length > 0) return String(report.consoleEntries.length);
  if (id === 'assets' && report.assets.length > 0) return String(report.assets.length);
  if (id === 'cookies' && report.cookies.length > 0) return String(report.cookies.length);
  return null;
}

export interface SidebarProps {
  open: boolean;
  activeModuleId: string;
  isHighlighted?: boolean;
  onSelectModule: (moduleId: string) => void;
  report: InspectionReport | null;
  onBrandClick?: () => void;
}

/**
 * Fixed 220px collapsible sidebar matching the WeDebug Design Specification.
 * Shares NAV_GROUPS with FloatingDock to prevent duplicate definitions.
 */
export function Sidebar({
  open,
  activeModuleId,
  isHighlighted = true,
  onSelectModule,
  report,
  onBrandClick,
}: SidebarProps) {
  if (!open) return null;

  return (
    <aside
      aria-label="WeDebug navigation"
      className="flex h-full w-[var(--wd-sidebar-width)] shrink-0 flex-col border-r border-[var(--line)] bg-[var(--side)] select-none"
    >
      {/* Brand Row (48px) */}
      <button
        type="button"
        onClick={onBrandClick}
        className="wd-focus-inset flex h-[var(--wd-brand-height)] shrink-0 items-center gap-2 px-[18px] text-left"
      >
        <AppLogo size={22} />
        <span className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--text)]">
          WeDebug
        </span>
      </button>

      {/* Scrollable Grouped Navigation */}
      <nav className="min-h-0 flex-1 overflow-y-auto px-[10px] pb-3">
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.label} className="mb-0.5">
            <div className="px-[10px] pt-3 pb-1 text-[11px] font-semibold text-[var(--muted)]">
              {group.label}
            </div>
            <div className="flex flex-col gap-[1px]">
              {group.items.map((item) => {
                const isActive = isHighlighted && item.id === activeModuleId;
                const badge = getBadgeCount(item.id, report);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelectModule(item.id)}
                    className={`wd-focus flex h-[30px] w-full items-center gap-[9px] rounded-[7px] px-[10px] text-left text-[13px] transition-colors duration-100 ${
                      isActive
                        ? 'bg-[var(--sel)] font-semibold text-[var(--text)]'
                        : 'bg-transparent font-normal text-[var(--text)] hover:bg-[var(--wd-bg-hover)]'
                    }`}
                  >
                    <Icon name={item.icon} size="md" className="text-[var(--accent)]" />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {badge && (
                      <span className="wd-tabular text-[11px] font-normal text-[var(--muted)]">
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
