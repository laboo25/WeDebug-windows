export type IconName =
  | 'sun'
  | 'moon'
  | 'search'
  | 'download'
  | 'close'
  | 'menu'
  | 'error'
  | 'warning'
  | 'check'
  | 'info'
  | 'copy'
  | 'external-link'
  | 'file-code'
  | 'arrow-left'
  | 'arrow-right'
  | 'refresh'
  | 'plus'
  | 'lock'
  | 'globe'
  | 'window-minimize'
  | 'window-maximize'
  | 'window-restore'
  | 'layout-split'
  | 'window-float'
  | 'cursor-select'
  | 'desktop'
  | 'tablet'
  | 'smartphone';

const REMIX_CLASS_MAP: Record<IconName, string> = {
  sun: 'ri-sun-line',
  moon: 'ri-moon-line',
  search: 'ri-search-line',
  download: 'ri-download-2-line',
  close: 'ri-close-line',
  menu: 'ri-menu-line',
  error: 'ri-error-warning-line',
  warning: 'ri-alert-line',
  check: 'ri-checkbox-circle-line',
  info: 'ri-information-line',
  copy: 'ri-file-copy-line',
  'external-link': 'ri-external-link-line',
  'file-code': 'ri-file-code-line',
  'arrow-left': 'ri-arrow-left-line',
  'arrow-right': 'ri-arrow-right-line',
  refresh: 'ri-refresh-line',
  plus: 'ri-add-line',
  lock: 'ri-lock-line',
  globe: 'ri-global-line',
  'window-minimize': 'ri-subtract-line',
  'window-maximize': 'ri-checkbox-blank-line',
  'window-restore': 'ri-checkbox-multiple-blank-line',
  'layout-split': 'ri-layout-column-line',
  'window-float': 'ri-picture-in-picture-2-line',
  'cursor-select': 'ri-cursor-line',
  desktop: 'ri-computer-line',
  tablet: 'ri-tablet-line',
  smartphone: 'ri-smartphone-line',
};

export interface IconProps {
  name: IconName;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASS: Record<NonNullable<IconProps['size']>, string> = {
  xs: 'text-xs leading-none',
  sm: 'text-sm leading-none',
  md: 'text-base leading-none',
  lg: 'text-lg leading-none',
};

/**
 * Centralized reusable Remix Icon component.
 * Mirrors wedebug-native/ui/styles/icons.slint.
 */
export function Icon({ name, className = '', size = 'md' }: IconProps) {
  return (
    <i
      className={`${REMIX_CLASS_MAP[name]} ${SIZE_CLASS[size]} inline-flex shrink-0 items-center justify-center ${className}`}
      aria-hidden="true"
    />
  );
}
