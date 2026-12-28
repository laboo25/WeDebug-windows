export interface FilterOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export interface FilterTabsProps<T extends string> {
  options: Array<FilterOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
}

export function FilterTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = 'Filter options',
}: FilterTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex max-w-full items-center gap-5 overflow-x-auto border-b border-[var(--wd-border-subtle)]"
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`wd-focus -mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-[12.5px] font-medium transition-colors duration-150 ${
              active
                ? 'border-[var(--wd-text-primary)] text-[var(--wd-text-primary)]'
                : 'border-transparent text-[var(--wd-text-muted)] hover:text-[var(--wd-text-primary)]'
            }`}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span className="wd-mono text-[11px] opacity-75">{opt.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
