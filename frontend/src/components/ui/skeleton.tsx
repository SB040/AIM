import type { HTMLAttributes } from 'react';

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  width?: string | number;
  height?: string | number;
  variant?: 'line' | 'circle' | 'rect';
  shimmer?: boolean;
}

export function Skeleton({
  width,
  height,
  variant = 'rect',
  shimmer = true,
  className = '',
  style,
  ...props
}: SkeletonProps) {
  const base = shimmer ? 'shimmer' : 'skeleton';
  const shape = variant === 'circle' ? 'rounded-full' : variant === 'line' ? 'rounded' : 'rounded-[6px]';

  return (
    <div
      className={`${base} ${shape} ${className}`}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        ...style,
      }}
      {...props}
    />
  );
}

export function SkeletonText({ lines = 3, className = '' }: { lines?: number; className?: string }) {
  return (
    <div className={`space-y-2 ${className}`}>
      {[...Array(lines)].map((_, i) => (
        <Skeleton
          key={i}
          variant="line"
          height={14}
          width={i === lines - 1 ? '60%' : '100%'}
        />
      ))}
    </div>
  );
}

export function KpiSkeleton() {
  return (
    <div className="kpi-tile animate-pulse">
      <Skeleton variant="line" height={10} width={80} shimmer={false} className="mb-3" />
      <Skeleton variant="line" height={28} width={64} shimmer={false} className="mb-1" />
      <Skeleton variant="line" height={10} width={48} shimmer={false} />
    </div>
  );
}
