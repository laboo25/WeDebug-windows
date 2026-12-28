export interface MetricItem {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'ok' | 'warn' | 'error';
  onClick?: () => void;
}

export interface MetricStripProps {
  items: MetricItem[];
}

const VALUE_TONE_CLASS: Record<NonNullable<MetricItem['tone']>, string> = {
  default: 'text-[var(--wd-text-primary)]',
  ok: 'text-[var(--wd-status-ok)]',
  warn: 'text-[var(--wd-status-warn)]',
  error: 'text-[var(--wd-status-error)]',
};

export function MetricStrip({ items }: MetricStripProps) {
  return (
    <div className="grid grid-cols-2 gap-2 border-b border-[var(--wd-border-subtle)] pb-5 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => {
        const valueColor = VALUE_TONE_CLASS[item.tone ?? 'default'];
        const inner = (
          <>
            <div className="truncate text-[11px] font-medium text-[var(--wd-text-muted)]">
              {item.label}
            </div>
            <div className={`wd-mono mt-0.5 truncate text-xl font-semibold tracking-tight ${valueColor}`}>
              {item.value}
            </div>
            {item.hint && (
              <div className="mt-0.5 truncate text-[11px] text-[var(--wd-text-secondary)]">
                {item.hint}
              </div>
            )}
          </>
        );

        if (item.onClick) {
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              title={`Open ${item.label} details`}
              className="wd-focus min-w-0 rounded-[var(--wd-radius-md)] px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[var(--wd-bg-surface-alt)]"
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={item.label} className="min-w-0 px-2.5 py-2">
            {inner}
          </div>
        );
      })}
    </div>
  );
}
