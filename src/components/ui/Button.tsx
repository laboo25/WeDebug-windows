import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'raised' | 'ghost';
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
  const heightClass =
    size === 'sm'
      ? 'h-[30px] px-3 text-[12px] rounded-[var(--wd-radius-md)]'
      : 'h-[34px] px-4 text-[13px] rounded-[var(--wd-radius-lg)]';

  const variantClasses =
    variant === 'primary'
      ? 'bg-[var(--primary)] text-white font-semibold border border-transparent'
      : variant === 'raised'
        ? 'bg-[var(--raised)] text-[var(--text)] font-medium border border-[var(--line)]'
        : variant === 'ghost'
          ? 'bg-transparent text-[var(--muted)] font-medium border border-transparent hover:bg-[var(--wd-bg-hover)] hover:text-[var(--text)]'
          : 'bg-[var(--fill)] text-[var(--text)] font-medium border border-transparent';

  return (
    <button
      type={type}
      className={`wd-focus wd-btn-hover inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-45 ${heightClass} ${variantClasses} ${className}`}
      style={style}
      {...props}
    >
      {children}
    </button>
  );
}
