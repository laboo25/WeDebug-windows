import type { ReactNode } from 'react';

export interface EmptyStateProps {
  title: string;
  description: string;
  actions?: ReactNode;
}

export function EmptyState({ title, description, actions }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:py-28">
      <h1 className="text-balance text-2xl font-semibold tracking-[-0.025em] text-[var(--wd-text-primary)] sm:text-[28px]">
        {title}
      </h1>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-[var(--wd-text-secondary)]">
        {description}
      </p>
      {actions && (
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">{actions}</div>
      )}
    </div>
  );
}
