import type { Severity } from '../../core/types';
import { Icon, type IconName } from './Icon';

export interface SeverityLabelProps {
  severity: Severity;
}

const CONFIG: Record<Severity, { label: string; color: string; icon: IconName }> = {
  error: { label: 'Error', color: 'var(--wd-status-error)', icon: 'error' },
  warn: { label: 'Warning', color: 'var(--wd-status-warn)', icon: 'warning' },
  pass: { label: 'Pass', color: 'var(--wd-status-ok)', icon: 'check' },
  info: { label: 'Info', color: 'var(--wd-status-info)', icon: 'info' },
};

export function SeverityLabel({ severity }: SeverityLabelProps) {
  const { label, color, icon } = CONFIG[severity];
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold"
      style={{ color }}
    >
      <Icon name={icon} size="sm" />
      <span>{label}</span>
    </span>
  );
}
