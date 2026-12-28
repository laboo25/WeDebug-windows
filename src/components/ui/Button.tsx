import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  children: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  style,
  children,
  ...props
}: ButtonProps) {
  const heightClass = size === 'sm' ? 'h-8 px-3 text-xs' : 'h-[34px] px-3.5 text-[13px]';

  const variantClasses =
    variant === 'primary'
      ? 'border border-transparent bg-[var(--wd-accent)] text-[var(--wd-accent-text)] hover:bg-[var(--wd-accent-hover)]'
      : variant === 'ghost'
        ? 'border border-transparent bg-transparent text-[var(--wd-text-secondary)] hover:bg-[var(--wd-bg-surface-alt)] hover:text-[var(--wd-text-primary)]'
        : 'border border-[var(--wd-border-subtle)] bg-[var(--wd-bg-surface)] text-[var(--wd-text-primary)] hover:bg-[var(--wd-bg-surface-alt)] hover:border-[var(--wd-border-strong)]';

  return (
    <button
      type={type}
      className={`wd-focus inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[var(--wd-radius-md)] font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 ${heightClass} ${variantClasses} ${className}`}
      style={style}
      {...props}
    >
      {children}
    </button>
  );
}
