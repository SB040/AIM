'use client';

import {
  FolderKanban,
  Truck,
  TrendingUp,
  DollarSign,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  XCircle,
  UserX,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/layout';
import { StatusBadge } from '@/components/ui';
import { KpiSkeleton } from '@/components/ui/skeleton';
import { useApi } from '@/lib/hooks/use-api';
import { formatCents } from '@/lib/auth/helpers';
import type { DashboardStats, Task } from '@/types';

export default function DashboardPage() {
  const { data: stats, loading } = useApi<DashboardStats>('/dashboard/stats');

  const overdueCount    = stats?.tasks_by_status?.failed ?? 0;
  const noShowCount     = stats?.tasks_by_status?.no_show ?? 0;
  const unassignedCount = stats?.tasks_by_status?.pending ?? 0;
  const inProgressCount = stats?.tasks_by_status?.in_progress ?? 0;
  const onHoldProjects  = stats?.projects_by_status?.on_hold ?? 0;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="What needs your attention today"
      />

      <div className="page-content space-y-5">

        {/* ─── Alert banner (Stripe-style left border) ──── */}
        {!loading && (overdueCount > 0 || noShowCount > 0 || unassignedCount > 10 || onHoldProjects > 0) && (
          <div className="alert-banner flex items-start gap-3">
            <div className="flex flex-wrap gap-x-5 gap-y-1.5">
              {overdueCount > 0 && (
                <Link href="/dashboard/tasks?status=failed" className="flex items-center gap-1.5 text-[13px] text-[#F87171] hover:text-[#FCA5A5] transition-colors">
                  <XCircle className="w-3.5 h-3.5" />
                  <span className="font-medium">{overdueCount}</span>
                  <span style={{ color: 'var(--ink-tertiary)' }}>failed installations need review</span>
                </Link>
              )}
              {noShowCount > 0 && (
                <Link href="/dashboard/tasks?status=no_show" className="flex items-center gap-1.5 text-[13px] text-[#F59E0B] hover:text-[#FCD34D] transition-colors">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span className="font-medium">{noShowCount}</span>
                  <span style={{ color: 'var(--ink-tertiary)' }}>no-show tasks need re-scheduling</span>
                </Link>
              )}
              {unassignedCount > 10 && (
                <Link href="/dashboard/tasks?status=pending" className="flex items-center gap-1.5 text-[13px] text-[#FBBF24] hover:text-[#FDE68A] transition-colors">
                  <UserX className="w-3.5 h-3.5" />
                  <span className="font-medium">{unassignedCount}</span>
                  <span style={{ color: 'var(--ink-tertiary)' }}>tasks unassigned</span>
                </Link>
              )}
              {onHoldProjects > 0 && (
                <Link href="/dashboard/projects?status=on_hold" className="flex items-center gap-1.5 text-[13px] text-[#FBBF24] hover:text-[#FDE68A] transition-colors">
                  <Clock className="w-3.5 h-3.5" />
                  <span className="font-medium">{onHoldProjects}</span>
                  <span style={{ color: 'var(--ink-tertiary)' }}>project{onHoldProjects > 1 ? 's' : ''} on hold</span>
                </Link>
              )}
            </div>
          </div>
        )}

        {/* ─── ROW 1: KPI Grid ──────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {loading ? (
            [...Array(4)].map((_, i) => <KpiSkeleton key={i} />)
          ) : stats ? (
            <>
              <KpiTile
                label="Active Projects"
                value={stats.active_projects}
                href="/dashboard/projects?status=active"
              />
              <KpiTile
                label="Vehicles in Pipeline"
                value={stats.total_vehicles.toLocaleString()}
                href="/dashboard/vehicles"
              />
              <KpiTile
                label="Completion Rate"
                value={`${stats.completion_rate}%`}
                trend={{ value: 2.4, positive: true }}
              />
              <KpiTile
                label="Pending Billing"
                value={formatCents(stats.pending_billing)}
                href="/dashboard/billing"
              />
            </>
          ) : null}
        </div>

        {/* ─── ROW 2: Attention (dominant) + Health (secondary) ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

          {/* Needs Attention — PRIMARY focus, larger */}
          <div className="lg:col-span-3 card p-0 overflow-hidden"
            style={{ background: 'var(--surface-overlay)', border: '1px solid var(--border-default)' }}>
            <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              <h3 className="text-[14px] font-semibold" style={{ color: 'var(--ink-primary)' }}>Needs Attention</h3>
              <Link href="/dashboard/tasks" className="flex items-center gap-1 text-[11px] text-[#3B82F6] hover:text-[#60A5FA] transition-colors">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div>
              <AttentionRow
                icon={<XCircle className="w-4 h-4" />}
                label="Failed installations"
                count={loading ? '—' : overdueCount}
                severity="error"
                href="/dashboard/tasks?status=failed"
              />
              {(loading || noShowCount > 0) && (
                <AttentionRow
                  icon={<AlertTriangle className="w-4 h-4" />}
                  label="No-show tasks pending re-scheduling"
                  count={loading ? '—' : noShowCount}
                  severity="warning"
                  href="/dashboard/tasks?status=no_show"
                />
              )}
              <AttentionRow
                icon={<UserX className="w-4 h-4" />}
                label="Unassigned tasks"
                count={loading ? '—' : unassignedCount}
                severity="warning"
                href="/dashboard/tasks?status=pending"
              />
              <AttentionRow
                icon={<Clock className="w-4 h-4" />}
                label="In progress (may be stale)"
                count={loading ? '—' : inProgressCount}
                severity="neutral"
                href="/dashboard/tasks?status=in_progress"
              />
              <AttentionRow
                icon={<DollarSign className="w-4 h-4" />}
                label="Billing summaries pending"
                count={2}
                severity="info"
                href="/dashboard/billing"
              />
            </div>
          </div>

          {/* Project Health — SECONDARY */}
          <div className="lg:col-span-2 card p-0 overflow-hidden">
            <div className="px-5 py-3" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              <h3 className="text-[13px] font-semibold" style={{ color: 'var(--ink-primary)' }}>Project Health</h3>
            </div>
            <div className="p-4 space-y-2">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="skeleton h-5 w-20 rounded" />
                    <div className="skeleton h-4 w-6 rounded" />
                  </div>
                ))
              ) : stats ? (
                Object.entries(stats.projects_by_status).map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between py-0.5">
                    <StatusBadge status={status} />
                    <span className="text-[14px] font-semibold tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{count}</span>
                  </div>
                ))
              ) : null}
            </div>

            <div className="px-4 pt-1 pb-4" style={{ borderTop: '1px solid var(--border-subtle)' }}>
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] mt-2.5 mb-2" style={{ color: 'var(--ink-muted)' }}>Task Pipeline</p>
              <div className="space-y-1.5">
                {loading ? (
                  [...Array(4)].map((_, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="skeleton h-5 w-20 rounded" />
                      <div className="skeleton flex-1 h-1.5 rounded-full" />
                      <div className="skeleton h-4 w-6 rounded" />
                    </div>
                  ))
                ) : stats ? (
                  (() => {
                    const total = Object.values(stats.tasks_by_status).reduce((a, b) => a + b, 0);
                    return Object.entries(stats.tasks_by_status).map(([status, count]) => {
                      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                      return (
                        <div key={status} className="flex items-center gap-2">
                          <StatusBadge status={status} className="w-[80px] justify-center" />
                          <div className="progress-bar flex-1">
                            <div className="progress-bar-fill bg-[#3B82F6]/50" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-[11px] w-6 text-right tabular-nums" style={{ color: 'var(--ink-muted)' }}>{count}</span>
                        </div>
                      );
                    });
                  })()
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* ─── Recent Activity ──────────────────────────── */}
        <div className="card p-0 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
            <h3 className="text-[13px] font-semibold" style={{ color: 'var(--ink-primary)' }}>Recent Completions</h3>
            <Link href="/dashboard/tasks" className="flex items-center gap-1 text-[11px] text-[#3B82F6] hover:text-[#60A5FA] transition-colors">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {loading ? (
            <div>
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center justify-between px-5 py-2.5" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <div className="flex items-center gap-3">
                    <div className="skeleton w-4 h-4 rounded-full" />
                    <div className="skeleton h-4 w-32 rounded" />
                  </div>
                  <div className="skeleton h-4 w-24 rounded" />
                </div>
              ))}
            </div>
          ) : !stats || stats.recent_completions.length === 0 ? (
            <p className="px-5 py-10 text-center text-[13px]" style={{ color: 'var(--ink-muted)' }}>No recent activity</p>
          ) : (
            <div>
              {stats.recent_completions.map((task: Task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between px-5 py-2.5 transition-colors hover-highlight"
                  style={{ borderBottom: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] flex-shrink-0" />
                    <span className="mono" style={{ color: 'var(--ink-primary)' }}>{task.vehicle_vin}</span>
                    <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>{task.device_type_code}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-[12px]" style={{ color: 'var(--ink-tertiary)' }}>{task.vendor_name}</span>
                    <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      {task.completed_at ? new Date(task.completed_at).toLocaleDateString() : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

// ─── KPI Tile (clean, minimal — number dominates) ─────────────

function KpiTile({
  label,
  value,
  href,
  trend,
}: {
  label: string;
  value: string | number;
  href?: string;
  trend?: { value: number; positive: boolean };
}) {
  const content = (
    <div className="kpi-tile h-full">
      <p className="kpi-tile-label">{label}</p>
      <p className="kpi-tile-value">{value}</p>
      {trend && (
        <div className={`flex items-center gap-1 kpi-tile-change ${trend.positive ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
          {trend.positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          <span>{trend.positive ? '+' : ''}{trend.value}%</span>
        </div>
      )}
    </div>
  );

  if (href) return <Link href={href} className="block">{content}</Link>;
  return content;
}

// ─── Attention Row ────────────────────────────────────────────

const SEVERITY_STYLES = {
  error:   { icon: 'text-[#F87171]', count: 'text-[#F87171]', hover: 'rgba(239,68,68,0.04)' },
  warning: { icon: 'text-[#FBBF24]', count: 'text-[#FBBF24]', hover: 'rgba(245,158,11,0.04)' },
  neutral: { icon: 'var(--ink-tertiary)', count: 'var(--ink-secondary)', hover: 'rgba(255,255,255,0.02)' },
  info:    { icon: 'text-[#60A5FA]', count: 'text-[#60A5FA]', hover: 'rgba(59,130,246,0.04)' },
};

function AttentionRow({ icon, label, count, severity, href }: {
  icon: React.ReactNode;
  label: string;
  count: number | string;
  severity: keyof typeof SEVERITY_STYLES;
  href: string;
}) {
  const s = SEVERITY_STYLES[severity];
  return (
    <Link
      href={href}
      className="flex items-center justify-between px-5 py-3 transition-colors group"
      style={{ borderBottom: '1px solid var(--border-subtle)' }}
      onMouseOver={(e) => e.currentTarget.style.background = s.hover}
      onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
    >
      <div className="flex items-center gap-3">
        <span className={s.icon.startsWith('text-') ? s.icon : ''} style={!s.icon.startsWith('text-') ? { color: s.icon } : undefined}>{icon}</span>
        <span className="text-[13px] group-hover:text-[#F4F4F5] transition-colors" style={{ color: 'var(--ink-secondary)' }}>{label}</span>
      </div>
      <div className="flex items-center gap-2.5">
        <span className={`text-[18px] font-semibold tabular-nums leading-none ${s.count.startsWith('text-') ? s.count : ''}`}
          style={!s.count.startsWith('text-') ? { color: s.count } : undefined}>{count}</span>
        <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-50 transition-opacity" />
      </div>
    </Link>
  );
}
