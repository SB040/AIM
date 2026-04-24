import type { ReactNode, HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  elevated?: boolean;
  padding?: boolean;
}

export function Card({ children, elevated, padding = true, className = '', ...props }: CardProps) {
  return (
    <div
      className={`${elevated ? 'card-elevated' : 'card'} ${padding ? 'p-5' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className = '',
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-start justify-between mb-4 ${className}`}>
      <div>
        <h3 className="text-[14px] font-semibold leading-tight" style={{ color: 'var(--ink-primary)' }}>{title}</h3>
        {description && (
          <p className="text-[12px] mt-0.5" style={{ color: 'var(--ink-tertiary)' }}>{description}</p>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  change,
  icon,
}: {
  label: string;
  value: string | number;
  change?: { value: number; positive: boolean };
  icon?: ReactNode;
}) {
  return (
    <div className="kpi-tile">
      <p className="kpi-tile-label">{label}</p>
      <p className="kpi-tile-value">{value}</p>
      {change && (
        <p className={`kpi-tile-change ${change.positive ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
          {change.positive ? '+' : ''}{change.value}%
        </p>
      )}
    </div>
  );
}
