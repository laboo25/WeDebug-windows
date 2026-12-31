import type { ReactNode } from 'react';

export interface PanelHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PanelHeader({ title, subtitle, actions }: PanelHeaderProps) {
  return (
    <div className="wd-panel-header flex flex-col gap-3 border-b border-[var(--wd-border-subtle)] pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="wd-panel-header-text min-w-0">
        <h2 className="wd-heading text-balance text-[19px] font-semibold text-[var(--wd-text-primary)]">
          {title}
        </h2>
        {subtitle && (
          <p className="wd-selectable mt-1 max-w-2xl break-all text-[12.5px] leading-relaxed text-[var(--wd-text-secondary)]">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="wd-panel-header-actions flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}
