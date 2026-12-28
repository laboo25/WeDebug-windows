import type { ReactNode } from 'react';

export interface PanelHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PanelHeader({ title, subtitle, actions }: PanelHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-[var(--wd-border-subtle)] pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h2 className="text-balance text-[19px] font-semibold tracking-[-0.015em] text-[var(--wd-text-primary)]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 max-w-2xl break-all text-[13px] leading-relaxed text-[var(--wd-text-secondary)]">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}
