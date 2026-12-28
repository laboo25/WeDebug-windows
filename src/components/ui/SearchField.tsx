import { Icon } from './Icon';

export interface SearchFieldProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

export function SearchField({
  value,
  onChange,
  placeholder = 'Filter entries...',
  ariaLabel = 'Filter entries',
}: SearchFieldProps) {
  return (
    <div className="relative flex w-full items-center sm:w-64">
      <Icon
        name="search"
        size="sm"
        className="pointer-events-none absolute left-2.5 text-[var(--wd-text-muted)]"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="wd-focus h-8 w-full rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] pl-8 pr-7 text-xs text-[var(--wd-text-primary)] placeholder:text-[var(--wd-text-muted)]"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear filter"
          className="wd-focus absolute right-1.5 rounded p-0.5 text-[var(--wd-text-muted)] hover:text-[var(--wd-text-primary)]"
        >
          <Icon name="close" size="sm" />
        </button>
      )}
    </div>
  );
}
