import type { KeyValueEntry } from '../../core/types';

export interface KeyValueListProps {
  rows: KeyValueEntry[];
  emptyMessage?: string;
  monoValues?: boolean;
}

export function KeyValueList({
  rows,
  emptyMessage = 'No matching entries.',
  monoValues = true,
}: KeyValueListProps) {
  if (!rows.length) {
    return (
      <p className="py-10 text-center text-[13px] text-[var(--wd-text-muted)]">{emptyMessage}</p>
    );
  }

  return (
    <div className="divide-y divide-[var(--wd-border-subtle)]">
      {rows.map((row, idx) => (
        <div
          key={`${row.key}-${idx}`}
          className="grid grid-cols-1 gap-1 py-3 transition-colors duration-100 hover:bg-[var(--wd-bg-surface-alt)] sm:grid-cols-[minmax(160px,220px)_1fr_auto] sm:items-baseline sm:gap-5 sm:px-2 sm:-mx-2 sm:rounded-[var(--wd-radius-sm)]"
        >
          <div
            className="truncate text-[12px] font-medium text-[var(--wd-text-primary)]"
            title={row.key}
          >
            {row.key}
          </div>
          <div
            className={`min-w-0 break-words text-[12.5px] leading-relaxed text-[var(--wd-text-secondary)] ${
              monoValues ? 'wd-mono text-[12px]' : ''
            }`}
          >
            {row.value || '—'}
          </div>
          {row.note && (
            <div className="wd-mono shrink-0 text-[11px] text-[var(--wd-text-muted)] sm:text-right">
              {row.note}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
