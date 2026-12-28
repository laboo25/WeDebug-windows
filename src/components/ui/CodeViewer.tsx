import { useState } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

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
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="overflow-hidden rounded-[var(--wd-radius-md)] border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-canvas)]">
      {(filename || code) && (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] px-3 py-2">
          <span className="wd-mono min-w-0 truncate text-xs text-[var(--wd-text-secondary)]">
            {filename || 'Source'}
          </span>
          <Button variant="ghost" size="sm" onClick={handleCopy} aria-label="Copy source code">
            <Icon name={copied ? 'check' : 'copy'} size="sm" />
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </Button>
        </div>
      )}
      <pre className={`wd-mono m-0 overflow-auto p-4 text-xs leading-relaxed text-[var(--wd-text-primary)] ${maxHeightClass}`}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
