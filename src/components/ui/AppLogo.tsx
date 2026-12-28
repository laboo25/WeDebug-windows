export interface AppLogoProps {
  size?: number;
  className?: string;
}

/**
 * Reusable WeDebug brand icon component.
 * Uses the exact same SVG asset as the native Windows app (wedebug-native/assets/app-icon.svg).
 */
export function AppLogo({ size = 24, className = '' }: AppLogoProps) {
  return (
    <img
      src="/app-icon.svg"
      alt="WeDebug icon"
      width={size}
      height={size}
      className={`shrink-0 select-none rounded-[22%] object-contain ${className}`}
      draggable={false}
    />
  );
}
