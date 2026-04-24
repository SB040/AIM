import type { ReactNode } from 'react';

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'blue';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'badge-neutral',
  success: 'badge-success',
  warning: 'badge-warning',
  error:   'badge-error',
  info:    'badge-info',
  blue:    'badge-blue',
};

export function Badge({ variant = 'default', children, className = '' }: BadgeProps) {
  return (
    <span className={`${variantClasses[variant]} ${className}`}>
      {children}
    </span>
  );
}

// Convenience mappers for common status values
const STATUS_VARIANT_MAP: Record<string, BadgeVariant> = {
  // Project statuses
  draft:       'default',
  active:      'info',
  in_progress: 'info',
  on_hold:     'warning',
  completed:   'success',
  cancelled:   'error',
  // Task statuses
  pending:              'default',
  assigned:             'info',
  scheduled:            'info',
  failed:               'error',
  no_show:              'warning',
  requires_attention:   'warning',
  // Billing statuses
  submitted:    'info',
  approved:     'success',
  rejected:     'error',
  synced:       'success',
  // Fleet statuses
  not_enrolled: 'default',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const variant = STATUS_VARIANT_MAP[status] ?? 'default';
  const label = status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <Badge variant={variant} className={className}>
      {label}
    </Badge>
  );
}
