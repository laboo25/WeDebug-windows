import { useEffect, useRef, useState } from 'react';
import { copyToClipboard } from '../../core/format';
import { Icon } from './Icon';

export interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  title?: string;
  className?: string;
  variant?: 'ghost' | 'secondary';
  size?: 'xs' | 'sm';
  disabled?: boolean;
}

/**
 * Single reusable copy-to-clipboard button used across Console, Diagnostics,
 * KeyValueList, CodeViewer, Network, Cookies, Storage, and Elements.
 */
export function CopyButton({
  text,
  label,
  copiedLabel = 'Copied',
  ariaLabel,
  title,
  className = '',
  variant = 'ghost',
  size = 'xs',
  disabled = false,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (disabled || !text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setCopied(false), 1400);
    }
  };

  const sizeClass =
    size === 'sm'
      ? label
        ? 'h-[30px] px-2.5 text-[12px] gap-1.5'
        : 'h-[28px] w-[28px]'
      : label
        ? 'h-[24px] px-2 text-[11.5px] gap-1'
        : 'h-[24px] w-[24px]';

  const variantClass =
    variant === 'secondary'
      ? 'border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface-alt)] text-[var(--wd-text-primary)] hover:bg-[var(--wd-bg-sel)]'
      : 'bg-transparent text-[var(--wd-text-muted)] hover:bg-[var(--wd-bg-hover)] hover:text-[var(--wd-text-primary)]';

  return (
    <button
      type="button"
      onClick={(e) => void handleClick(e)}
      disabled={disabled || !text}
      aria-label={ariaLabel || title || (label ? label : 'Copy value')}
      title={copied ? copiedLabel : title || (label ? label : 'Copy')}
      className={`wd-focus inline-flex shrink-0 items-center justify-center rounded-[var(--wd-radius-sm)] font-medium whitespace-nowrap transition-colors duration-100 disabled:pointer-events-none disabled:opacity-40 cursor-pointer ${sizeClass} ${variantClass} ${
        copied ? 'text-[var(--wd-status-ok)]' : ''
      } ${className}`}
    >
      <Icon name={copied ? 'check' : 'copy'} size="xs" />
      {label && <span>{copied ? copiedLabel : label}</span>}
    </button>
  );
}
