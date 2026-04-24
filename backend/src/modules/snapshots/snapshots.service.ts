import {
  Injectable, NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { EventsService } from '../events/events.service';
import { randomUUID } from 'crypto';

interface SnapshotPayload {
  generated_at: string;
  project: {
    id: string; name: string; status: string;
    customer_name: string; assignee_name: string | null;
    sla_date: string | null; kickoff_date: string | null;
    forecasted_end_date: string | null;
    completed_at: string | null; closed_at: string | null;
  };
  totals: {
    vehicles: number; tasks: number;
    completed: number; failed: number; no_shows: number;
  };
  tasks_by_vendor: Array<{ vendor_id: string; vendor_name: string;
    completed: number; failed: number; no_shows: number; total: number }>;
  no_shows: Array<{ task_id: string; reported_at: string; reason: string;
    cost_cents: number; vendor_name: string }>;
  billing: { total_cents: number; currency: string;
    summaries: Array<{ id: string; vendor_name: string; total_cents: number; status: string }> };
}

/**
 * Generates an immutable Completion Snapshot for a project.
 * Append-only — re-running creates a new snapshot row.
 */
@Injectable()
export class SnapshotsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
  ) {}

  async generate(projectId: string, scope: RequestScope, generatedBy: string) {
    const project = await this.db.queryOne<any>(
      `SELECT p.*, c.name AS customer_name, u.full_name AS assignee_name
         FROM projects p
         JOIN customers c ON c.id = p.customer_id
    LEFT JOIN users u    ON u.id = p.assignee_id
        WHERE p.id = $1 AND p.tenant_id = $2 AND p.deleted_at IS NULL`,
      [projectId, scope.tenantId],
    );
    if (!project) throw new NotFoundException('Project not found');

    const totals = await this.db.queryOne<any>(
      `SELECT
         (SELECT COUNT(*) FROM vehicles v WHERE v.project_id = $1 AND v.deleted_at IS NULL) AS vehicles,
         (SELECT COUNT(*) FROM tasks    t WHERE t.project_id = $1) AS tasks,
         (SELECT COUNT(*) FROM tasks    t WHERE t.project_id = $1 AND t.status = 'completed') AS completed,
         (SELECT COUNT(*) FROM tasks    t WHERE t.project_id = $1 AND t.status = 'failed')    AS failed,
         (SELECT COUNT(*) FROM no_shows ns WHERE ns.project_id = $1) AS no_shows`,
      [projectId],
    );

    const byVendor = await this.db.query<any>(
      `SELECT
         t.vendor_id, COALESCE(v.name,'(unassigned)') AS vendor_name,
         COUNT(*) FILTER (WHERE t.status = 'completed') AS completed,
         COUNT(*) FILTER (WHERE t.status = 'failed') AS failed,
         COUNT(*) FILTER (WHERE t.status = 'no_show') AS no_shows,
         COUNT(*) AS total
       FROM tasks t
  LEFT JOIN vendors v ON v.id = t.vendor_id
      WHERE t.project_id = $1
   GROUP BY t.vendor_id, v.name
   ORDER BY total DESC`,
      [projectId],
    );

    const noShows = await this.db.query<any>(
      `SELECT ns.task_id, ns.reported_at, ns.reason,
              ns.cost_cents, v.name AS vendor_name
         FROM no_shows ns
    LEFT JOIN vendors v ON v.id = ns.vendor_id
        WHERE ns.project_id = $1
     ORDER BY ns.reported_at DESC`,
      [projectId],
    );

    const billing = await this.db.query<any>(
      `SELECT bs.id, v.name AS vendor_name,
              bs.total_amount_cents, bs.status, bs.currency
         FROM billing_summaries bs
         JOIN vendors v ON v.id = bs.vendor_id
        WHERE bs.project_id = $1
     ORDER BY bs.created_at DESC`,
      [projectId],
    );

    const totalCost = billing.reduce(
      (sum: number, b: any) => sum + Number(b.total_amount_cents ?? 0), 0,
    );

    const payload: SnapshotPayload = {
      generated_at: new Date().toISOString(),
      project: {
        id: project.id, name: project.name, status: project.status,
        customer_name: project.customer_name, assignee_name: project.assignee_name,
        sla_date: project.sla_date, kickoff_date: project.kickoff_date,
        forecasted_end_date: project.forecasted_end_date,
        completed_at: project.completed_at, closed_at: project.closed_at,
      },
      totals: {
        vehicles: Number(totals?.vehicles ?? 0),
        tasks: Number(totals?.tasks ?? 0),
        completed: Number(totals?.completed ?? 0),
        failed: Number(totals?.failed ?? 0),
        no_shows: Number(totals?.no_shows ?? 0),
      },
      tasks_by_vendor: byVendor.map((r: any) => ({
        vendor_id: r.vendor_id, vendor_name: r.vendor_name,
        completed: Number(r.completed), failed: Number(r.failed),
        no_shows: Number(r.no_shows), total: Number(r.total),
      })),
      no_shows: noShows,
      billing: {
        total_cents: totalCost,
        currency: billing[0]?.currency ?? 'USD',
        summaries: billing.map((b: any) => ({
          id: b.id, vendor_name: b.vendor_name,
          total_cents: Number(b.total_amount_cents), status: b.status,
        })),
      },
    };

    const id = randomUUID();
    const [row] = await this.db.query(
      `INSERT INTO completion_snapshots
         (id, tenant_id, project_id, generated_by, payload,
          total_vehicles, total_tasks, completed_tasks, failed_tasks,
          no_show_tasks, total_cost_cents)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        id, scope.tenantId, projectId, generatedBy, JSON.stringify(payload),
        payload.totals.vehicles, payload.totals.tasks,
        payload.totals.completed, payload.totals.failed,
        payload.totals.no_shows, payload.billing.total_cents,
      ],
    );

    await this.events.emit({
      type: 'aim.project.completion_snapshot.generated.v1',
      aggregateType: 'project', aggregateId: projectId,
      tenantId: scope.tenantId, producedBy: generatedBy,
      payload: { snapshot_id: id },
    });

    return row;
  }

  async listForProject(projectId: string, scope: RequestScope) {
    return this.db.query(
      `SELECT id, generated_by, generated_at,
              total_vehicles, total_tasks, completed_tasks, failed_tasks,
              no_show_tasks, total_cost_cents
         FROM completion_snapshots
        WHERE project_id = $1 AND tenant_id = $2
     ORDER BY generated_at DESC`,
      [projectId, scope.tenantId],
    );
  }

  async getOne(id: string, scope: RequestScope) {
    const row = await this.db.queryOne(
      `SELECT * FROM completion_snapshots WHERE id = $1 AND tenant_id = $2`,
      [id, scope.tenantId],
    );
    if (!row) throw new NotFoundException('Snapshot not found');
    return row;
  }
}
