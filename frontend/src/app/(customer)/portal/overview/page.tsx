'use client';

import { BarChart3, Truck, ClipboardCheck, TrendingUp } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, StatCard, StatusBadge } from '@/components/ui';
import { useApi } from '@/lib/hooks/use-api';
import type { Project } from '@/types';

interface CustomerOverview {
  total_projects: number;
  total_vehicles: number;
  completed_tasks: number;
  completion_rate: number;
  projects: Project[];
}

export default function CustomerOverviewPage() {
  const { data: overview, loading } = useApi<CustomerOverview>('/portal/overview');

  if (loading || !overview) {
    return (
      <div>
        <PageHeader title="Overview" description="Your installation progress" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse"><div className="h-16" /></Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Overview" description="Your installation progress at a glance" />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Active Projects" value={overview.total_projects} icon={<BarChart3 className="w-5 h-5" />} />
        <StatCard label="Total Vehicles" value={overview.total_vehicles.toLocaleString()} icon={<Truck className="w-5 h-5" />} />
        <StatCard label="Tasks Completed" value={overview.completed_tasks.toLocaleString()} icon={<ClipboardCheck className="w-5 h-5" />} />
        <StatCard label="Completion Rate" value={`${overview.completion_rate}%`} icon={<TrendingUp className="w-5 h-5" />} />
      </div>

      <h3 className="text-lg font-semibold text-gray-100 mb-4">Your Projects</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {overview.projects.map((project) => {
          const pct = project.total_tasks > 0
            ? Math.round((project.completed_tasks / project.total_tasks) * 100)
            : 0;

          return (
            <Card key={project.id}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h4 className="font-semibold text-gray-100">{project.name}</h4>
                  <StatusBadge status={project.status} className="mt-1" />
                </div>
                <span className="text-2xl font-bold text-motive-cyan">{pct}%</span>
              </div>

              <div className="h-2 bg-bg-border rounded-full overflow-hidden mb-3">
                <div className="h-full bg-motive-cyan rounded-full transition-all" style={{ width: `${pct}%` }} />
              </div>

              <div className="flex items-center justify-between text-xs text-gray-400">
                <span>{project.completed_vehicles}/{project.total_vehicles} vehicles</span>
                <span>{project.completed_tasks}/{project.total_tasks} tasks</span>
                {project.target_completion_date && (
                  <span>Target: {new Date(project.target_completion_date).toLocaleDateString()}</span>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
