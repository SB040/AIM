import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  breadcrumbs?: { label: string; href?: string }[];
  meta?: ReactNode;
}

export function PageHeader({ title, description, action, breadcrumbs, meta }: PageHeaderProps) {
  return (
    <div className="px-6 pt-6 pb-5" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="flex items-center gap-1 mb-3">
          {breadcrumbs.map((crumb, i) => (
            <span key={crumb.label} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="w-3 h-3" style={{ color: 'var(--border-strong)' }} />}
              {crumb.href ? (
                <Link
                  href={crumb.href}
                  className="text-[12px] hover:text-[#A1A1AA] transition-colors"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-[12px]" style={{ color: 'var(--ink-tertiary)' }}>{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-[22px] font-semibold leading-tight tracking-tight truncate" style={{ color: 'var(--ink-primary)' }}>
              {title}
            </h1>
            {meta && <div className="flex items-center gap-2 flex-shrink-0">{meta}</div>}
          </div>
          {description && (
            <p className="text-[13px] mt-1 leading-snug" style={{ color: 'var(--ink-tertiary)' }}>{description}</p>
          )}
        </div>
        {action && <div className="flex items-center gap-2 flex-shrink-0">{action}</div>}
      </div>
    </div>
  );
}
