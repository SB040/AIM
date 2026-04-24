'use client';

import { PageHeader } from '@/components/layout';
import { Card, Badge } from '@/components/ui';
import { useApi } from '@/lib/hooks/use-api';

interface Rollup {
  active_projects: number; sla_at_risk: number; completed_30d: number;
  my_open_escalations: number; no_shows_7d: number;
}

interface Member {
  id: string; full_name: string; email: string;
  active_projects: number; sla_at_risk_projects: number; open_escalations: number;
  last_login_at: string | null;
}

interface ProjectRow {
  id: string; name: string; status: string;
  assignee_id: string | null; assignee_name: string | null;
  sla_at_risk: boolean; sla_at_risk_reason: string | null;
  sla_date: string | null; forecasted_end_date: string | null;
  completion_pct: string | number;
}

export default function TeamPage() {
  const { data: rollup } = useApi<Rollup>('/team/me');
  const { data: members } = useApi<Member[]>('/team/me/members');
  const { data: projects } = useApi<ProjectRow[]>('/team/me/projects');

  return (
    <div>
      <PageHeader title="My Team" description="Implementation Leader view across your direct reports." />

      {rollup && (
        <div className="grid grid-cols-5 gap-2 mb-4">
          {[
            { label: 'Active projects', value: rollup.active_projects },
            { label: 'SLA at risk', value: rollup.sla_at_risk },
            { label: 'Completed 30d', value: rollup.completed_30d },
            { label: 'My escalations', value: rollup.my_open_escalations },
            { label: 'No-shows 7d', value: rollup.no_shows_7d },
          ].map(k => (
            <Card key={k.label} className="text-center py-4">
              <div className="text-2xl font-semibold">{k.value}</div>
              <div className="text-[11px] uppercase tracking-wide text-gray-500 mt-1">{k.label}</div>
            </Card>
          ))}
        </div>
      )}

      <h2 className="text-sm font-semibold mb-2 mt-6">Team members</h2>
      <Card padding={false}>
        <div className="divide-y divide-[var(--border-subtle)]">
          {!members?.length ? (
            <div className="p-6 text-sm text-gray-500">No direct reports</div>
          ) : members.map(m => (
            <div key={m.id} className="p-3 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-medium">{m.full_name}</div>
                <div className="text-xs text-gray-500">{m.email}</div>
              </div>
              <div className="flex gap-2 text-xs">
                <span className="px-2 py-1 rounded bg-[rgba(59,130,246,0.1)] text-[#3B82F6]">
                  {m.active_projects} active
                </span>
                {m.sla_at_risk_projects > 0 && (
                  <span className="px-2 py-1 rounded bg-[rgba(251,146,60,0.1)] text-amber-400">
                    {m.sla_at_risk_projects} at risk
                  </span>
                )}
                {m.open_escalations > 0 && (
                  <span className="px-2 py-1 rounded bg-[rgba(239,68,68,0.1)] text-red-400">
                    {m.open_escalations} esc
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <h2 className="text-sm font-semibold mb-2 mt-6">Team projects</h2>
      <Card padding={false}>
        <div className="divide-y divide-[var(--border-subtle)]">
          {!projects?.length ? (
            <div className="p-6 text-sm text-gray-500">No projects</div>
          ) : projects.map(p => (
            <div key={p.id} className="p-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Badge variant={p.sla_at_risk ? 'warning' : 'default'}>{p.status}</Badge>
                  <span className="text-sm truncate">{p.name}</span>
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {p.assignee_name ? `Owner: ${p.assignee_name}` : 'No owner — needs triage'}
                  {p.sla_date ? ` · SLA ${p.sla_date}` : ''}
                </div>
                {p.sla_at_risk && p.sla_at_risk_reason && (
                  <div className="text-xs text-amber-400 mt-1">At risk: {p.sla_at_risk_reason}</div>
                )}
              </div>
              <div className="text-xs font-mono text-gray-500">{Number(p.completion_pct ?? 0).toFixed(0)}%</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
