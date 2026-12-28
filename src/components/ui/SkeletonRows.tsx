export interface SkeletonRowsProps {
  rows?: number;
}

export function SkeletonRows({ rows = 6 }: SkeletonRowsProps) {
  return (
    <div className="space-y-5 py-2">
      <div className="h-5 w-44 animate-pulse rounded bg-[var(--wd-bg-surface-alt)]" />
      <div className="divide-y divide-[var(--wd-border-subtle)]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="grid grid-cols-[150px_1fr] gap-5 py-3.5">
            <div className="h-3 animate-pulse rounded bg-[var(--wd-bg-surface-alt)]" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-[var(--wd-bg-surface-alt)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
