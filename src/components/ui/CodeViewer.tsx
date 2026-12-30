import { CopyButton } from './CopyButton';

export interface CodeViewerProps {
  code: string;
  filename?: string;
  maxHeightClass?: string;
}

export function CodeViewer({
  code,
  filename,
  maxHeightClass = 'max-h-[460px]',
}: CodeViewerProps) {
  return (
    <div className="overflow-hidden rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-canvas)]">
      {(filename || code) && (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] px-3 py-2">
          <span className="wd-mono wd-selectable min-w-0 truncate text-[11.5px] text-[var(--wd-text-secondary)]">
            {filename || 'Source'}
          </span>
          <CopyButton
            text={code}
            label="Copy"
            ariaLabel="Copy source code"
            size="sm"
          />
        </div>
      )}
      <pre className={`wd-code wd-selectable m-0 overflow-auto p-4 text-[12px] leading-relaxed text-[var(--wd-text-primary)] ${maxHeightClass}`}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
