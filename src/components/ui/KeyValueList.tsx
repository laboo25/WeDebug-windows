import type { KeyValueEntry } from '../../core/types';
import { CopyButton } from './CopyButton';

export interface KeyValueListProps {
  rows: KeyValueEntry[];
  emptyMessage?: string;
  monoValues?: boolean;
  showCopyAll?: boolean;
}

export function KeyValueList({
  rows,
  emptyMessage = 'No matching entries.',
  monoValues = true,
  showCopyAll = false,
}: KeyValueListProps) {
  if (!rows.length) {
    return (
      <p className="py-10 text-center text-[13px] text-[var(--wd-text-muted)]">{emptyMessage}</p>
    );
  }

  const allText = showCopyAll
    ? rows.map((r) => `${r.key}: ${r.value || '—'}`).join('\n')
    : '';

  return (
    <div className="space-y-2">
      {showCopyAll && (
        <div className="flex justify-end">
          <CopyButton text={allText} label="Copy all" variant="secondary" size="sm" />
        </div>
      )}
      <div className="divide-y divide-[var(--wd-border-subtle)] border-y border-[var(--wd-border-subtle)]">
        {rows.map((row, idx) => (
          <div
            key={`${row.key}-${idx}`}
            className="group grid grid-cols-1 gap-1.5 px-2.5 py-2.5 transition-colors duration-100 hover:bg-[var(--wd-bg-surface-alt)]/70 sm:grid-cols-[minmax(150px,220px)_1fr_auto_auto] sm:items-start sm:gap-4"
          >
            <div
              className="wd-selectable truncate text-[12px] font-medium text-[var(--wd-text-muted)]"
              title={row.key}
            >
              {row.key}
            </div>
            <div
              className={`wd-selectable min-w-0 break-words text-[12.5px] leading-relaxed text-[var(--wd-text-primary)] ${
                monoValues ? 'wd-mono text-[12px]' : ''
              }`}
            >
              {row.value || '—'}
            </div>
            <div className="flex items-center justify-end gap-2 sm:contents">
              {row.note ? (
                <div className="wd-mono shrink-0 text-[11px] text-[var(--wd-text-muted)] sm:pt-0.5 sm:text-right">
                  {row.note}
                </div>
              ) : (
                <div className="hidden sm:block" />
              )}
              <div className="flex shrink-0 items-center justify-end sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                <CopyButton
                  text={row.value || row.key}
                  ariaLabel={`Copy ${row.key}`}
                  title={`Copy ${row.key}`}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
