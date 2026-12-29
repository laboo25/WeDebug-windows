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
  | 'smartphone'
  | 'sidebar-toggle'
  | 'overview'
  | 'elements'
  | 'console'
  | 'network'
  | 'cookies'
  | 'storage'
  | 'diagnostics'
  | 'assets'
  | 'performance'
  | 'react-toolkit'
  | 'redux-toolkit'
  | 'lightroom-tools'
  | 'server-debug'
  | 'remote'
  | 'project'
  | 'native-source'
  | 'eye'
  | 'grip'
  | 'settings';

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
  'arrow-left': 'ri-arrow-left-s-line',
  'arrow-right': 'ri-arrow-right-s-line',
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
  'sidebar-toggle': 'ri-side-bar-line',
  overview: 'ri-layout-top-line',
  elements: 'ri-code-s-slash-line',
  console: 'ri-terminal-line',
  network: 'ri-arrow-up-down-line',
  cookies: 'ri-cookie-line',
  storage: 'ri-database-2-line',
  diagnostics: 'ri-pulse-line',
  assets: 'ri-links-line',
  performance: 'ri-speed-up-line',
  'react-toolkit': 'ri-stack-line',
  'redux-toolkit': 'ri-loop-right-line',
  'lightroom-tools': 'ri-equalizer-line',
  'server-debug': 'ri-server-line',
  remote: 'ri-smartphone-line',
  project: 'ri-settings-3-line',
  'native-source': 'ri-folder-code-line',
  eye: 'ri-eye-line',
  grip: 'ri-draggable',
  settings: 'ri-settings-3-line',
};

export interface IconProps {
  name: IconName;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASS: Record<NonNullable<IconProps['size']>, string> = {
  xs: 'text-[12px] leading-none',
  sm: 'text-[14px] leading-none',
  md: 'text-[16px] leading-none',
  lg: 'text-[18px] leading-none',
};

/**
 * Centralized reusable Remix Icon component (outline -line style).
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
