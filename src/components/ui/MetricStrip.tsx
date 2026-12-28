export interface MetricItem {
  label: string;
  value: string;
  hint?: string;
}

export interface MetricStripProps {
  items: MetricItem[];
}

export function MetricStrip({ items }: MetricStripProps) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-[var(--wd-border-subtle)] pb-6 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <div className="truncate text-[11px] font-medium text-[var(--wd-text-muted)]">
            {item.label}
          </div>
          <div className="wd-mono mt-1 truncate text-xl font-semibold tracking-tight text-[var(--wd-text-primary)]">
            {item.value}
          </div>
          {item.hint && (
            <div className="mt-0.5 truncate text-[11px] text-[var(--wd-text-secondary)]">
              {item.hint}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
