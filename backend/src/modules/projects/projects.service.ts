import {
  Injectable, NotFoundException, ConflictException,
  BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { EventsService } from '../events/events.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreateProjectDto, UpdateProjectDto,
  ChangeProjectStatusDto, AssignVendorDto, AssignAssigneeDto,
  ProjectListQueryDto, ProjectStatus, REASON_REQUIRED_STATUSES,
} from './dto/project.dto';
import { randomUUID } from 'crypto';

// Valid state transitions for the project state machine
const VALID_TRANSITIONS: Record<string, ProjectStatus[]> = {
  draft:           ['scheduled', 'active', 'cancelled'],
  scheduled:       ['active', 'on_hold', 'cancelled'],
  active:          ['in_progress', 'on_hold', 'cancelled'],
  in_progress:     ['completed', 'on_hold', 'cancelled'],
  on_hold:         ['active', 'in_progress', 'cancelled'],
  completed:       ['closed'],
  closed:          [],
  cancelled:       [],
  opp_closed_lost: [],
};

const TERMINAL_STATUSES: ProjectStatus[] = ['cancelled','closed','opp_closed_lost'];

@Injectable()
export class ProjectsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  // ─── Create ──────────────────────────────────────────────────────────────────

  async create(dto: CreateProjectDto, scope: RequestScope, createdBy: string) {
    if (dto.sf_opportunity_id) {
      const exists = await this.db.queryOne(
        `SELECT id FROM projects WHERE sf_opportunity_id = $1`,
        [dto.sf_opportunity_id],
      );
      if (exists) throw new ConflictException(
        `Project for SF opportunity ${dto.sf_opportunity_id} already exists`);
    }

    const [project] = await this.db.query(
      `INSERT INTO projects
         (id, tenant_id, customer_id, name, description, priority, sla_date,
          kickoff_date, forecasted_end_date,
          site_name, site_address, sf_opportunity_id, sf_opportunity_name,
          status, assignee_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'draft',$14,$15)
       RETURNING *`,
      [
        randomUUID(), scope.tenantId, dto.customer_id, dto.name,
        dto.description ?? null, dto.priority ?? 'normal',
        dto.sla_date ?? null,
        dto.kickoff_date ?? null, dto.forecasted_end_date ?? null,
        dto.site_name ?? null, dto.site_address ?? null,
        dto.sf_opportunity_id ?? null, dto.sf_opportunity_name ?? null,
        dto.assignee_id ?? null, createdBy,
      ],
    );

    await this.events.emit({
      type: 'aim.project.created.v1',
      aggregateType: 'project', aggregateId: project.id,
      tenantId: scope.tenantId, payload: project, producedBy: createdBy,
    });

    return project;
  }

  // ─── Read ────────────────────────────────────────────────────────────────────

  async findAll(query: ProjectListQueryDto, scope: RequestScope) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 25));
    const offset = (page - 1) * limit;

    const conditions: string[] = ['p.tenant_id = $1', 'p.deleted_at IS NULL'];
    const params: unknown[] = [scope.tenantId];
    let idx = 2;

    if (scope.customerId) {
      conditions.push(`p.customer_id = $${idx++}`);
      params.push(scope.customerId);
    }
    if (query.status) {
      conditions.push(`p.status = $${idx++}`);
      params.push(query.status);
    }
    if (query.customer_id && !scope.customerId) {
      conditions.push(`p.customer_id = $${idx++}`);
      params.push(query.customer_id);
    }
    if (query.assignee_id) {
      conditions.push(`p.assignee_id = $${idx++}`);
      params.push(query.assignee_id);
    }
    if (query.sla_at_risk !== undefined) {
      conditions.push(`p.sla_at_risk = $${idx++}`);
      params.push(query.sla_at_risk);
    }
    if (query.search) {
      conditions.push(`(p.name ILIKE $${idx} OR p.sf_opportunity_id ILIKE $${idx})`);
      params.push(`%${query.search}%`); idx++;
    }

    const where = conditions.join(' AND ');

    const [{ total }] = await this.db.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM projects p WHERE ${where}`, params,
    );

    const rows = await this.db.query(
      `SELECT p.*, c.name AS customer_name,
              u.full_name AS assignee_name,
              (SELECT COUNT(*) FROM vehicles v WHERE v.project_id = p.id AND v.deleted_at IS NULL) AS vehicle_count
       FROM projects p
       JOIN customers c ON c.id = p.customer_id
       LEFT JOIN users u ON u.id = p.assignee_id
       WHERE ${where}
       ORDER BY p.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset],
    );

    return {
      items: rows,
      pagination: { page, limit, total: parseInt(total), pages: Math.ceil(parseInt(total) / limit) },
    };
  }

  async findOne(id: string, scope: RequestScope) {
    const project = await this.db.queryOne(
      `SELECT p.*,
              c.name AS customer_name, c.contact_email AS customer_email,
              u.full_name AS assignee_name,
              (SELECT json_agg(json_build_object(
                'vendor_id', va.vendor_id, 'vendor_name', v.name, 'assigned_at', va.assigned_at
              )) FROM vendor_assignments va JOIN vendors v ON v.id = va.vendor_id
               WHERE va.project_id = p.id AND va.removed_at IS NULL) AS vendors,
              (SELECT json_build_object(
                'total', p.total_tasks, 'completed', p.completed_tasks,
                'pct', p.completion_pct
              )) AS progress
       FROM projects p
       JOIN customers c ON c.id = p.customer_id
       LEFT JOIN users u ON u.id = p.assignee_id
       WHERE p.id = $1 AND p.tenant_id = $2 AND p.deleted_at IS NULL`,
      [id, scope.tenantId],
    );

    if (!project) throw new NotFoundException(`Project ${id} not found`);
    this.assertCustomerScope(project, scope);
    return project;
  }

  // ─── Update ──────────────────────────────────────────────────────────────────

  async update(id: string, dto: UpdateProjectDto, scope: RequestScope) {
    const project = await this.findOne(id, scope);
    if (TERMINAL_STATUSES.includes(project.status)) {
      throw new BadRequestException(`Cannot edit a ${project.status} project`);
    }

    const [updated] = await this.db.query(
      `UPDATE projects SET
         name = COALESCE($1, name),
         description = COALESCE($2, description),
         priority = COALESCE($3, priority),
         sla_date = COALESCE($4, sla_date),
         site_name = COALESCE($5, site_name),
         site_address = COALESCE($6, site_address),
         kickoff_date = COALESCE($7, kickoff_date),
         forecasted_end_date = COALESCE($8, forecasted_end_date),
         assignee_id = COALESCE($9, assignee_id)
       WHERE id = $10 AND tenant_id = $11
       RETURNING *`,
      [dto.name, dto.description, dto.priority, dto.sla_date,
       dto.site_name, dto.site_address, dto.kickoff_date,
       dto.forecasted_end_date, dto.assignee_id,
       id, scope.tenantId],
    );

    await this.recomputeSlaAtRisk(id, scope.tenantId);
    return updated;
  }

  // ─── Status transition + cascade ─────────────────────────────────────────────

  async changeStatus(id: string, dto: ChangeProjectStatusDto, scope: RequestScope, actorId: string) {
    const project = await this.findOne(id, scope);
    const allowed = VALID_TRANSITIONS[project.status] ?? [];

    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition project from '${project.status}' to '${dto.status}'. ` +
        `Allowed: ${allowed.join(', ') || 'none'}`,
      );
    }

    if (REASON_REQUIRED_STATUSES.includes(dto.status) && !dto.reason?.trim()) {
      throw new BadRequestException(
        `A reason is required when transitioning to '${dto.status}'.`,
      );
    }

    if (dto.status === 'cancelled' && scope.userType !== 'internal') {
      throw new ForbiddenException('Only internal admins can cancel projects.');
    }

    const updated = await this.db.transaction(async (client) => {
      const timestamp =
        dto.status === 'active'      ? ', activated_at = COALESCE(activated_at, NOW())' :
        dto.status === 'completed'   ? ', completed_at = NOW()' :
        dto.status === 'closed'      ? ', closed_at = NOW()' :
        dto.status === 'cancelled'   ? ', cancelled_at = NOW()' :
        dto.status === 'opp_closed_lost' ? ', cancelled_at = NOW()' : '';

      const result = await client.query(
        `UPDATE projects
            SET status = $1,
                status_reason = $2,
                status_changed_at = NOW(),
                status_changed_by = $3
                ${timestamp}
          WHERE id = $4 AND tenant_id = $5
        RETURNING *`,
        [dto.status, dto.reason ?? null, actorId, id, scope.tenantId],
      );

      // Cascade cancel into open work orders + their tasks
      if (['cancelled','opp_closed_lost'].includes(dto.status)) {
        await client.query(
          `UPDATE work_orders
              SET status = 'cancelled',
                  status_reason = $1,
                  cancelled_at = NOW(),
                  cancelled_by = $2,
                  status_changed_at = NOW()
            WHERE project_id = $3 AND tenant_id = $4
              AND status NOT IN ('completed','cancelled')`,
          [dto.reason ?? 'project cancelled', actorId, id, scope.tenantId],
        );
        await client.query(
          `UPDATE tasks
              SET status = 'failed',
                  failed_at = COALESCE(failed_at, NOW()),
                  failure_reason = COALESCE(failure_reason, $1)
            WHERE project_id = $2 AND tenant_id = $3
              AND status IN ('pending','assigned','scheduled','in_progress')`,
          [dto.reason ?? 'project cancelled', id, scope.tenantId],
        );
      }

      return result.rows[0];
    });

    // Emit + notify (best-effort)
    await this.events.emit({
      type:
        dto.status === 'cancelled'        ? 'aim.project.cancelled.v1' :
        dto.status === 'opp_closed_lost'  ? 'aim.project.opp_closed_lost.v1' :
        dto.status === 'on_hold'          ? 'aim.project.on_hold.v1' :
        dto.status === 'completed'        ? 'aim.project.completed.v1' :
                                            'aim.project.status_changed.v1',
      aggregateType: 'project', aggregateId: id,
      tenantId: scope.tenantId, producedBy: actorId,
      payload: { from: project.status, to: dto.status, reason: dto.reason ?? null },
    });

    if (REASON_REQUIRED_STATUSES.includes(dto.status)) {
      await this.notifyStatusChange(updated, project.status, dto, scope.tenantId);
    }

    await this.recomputeSlaAtRisk(id, scope.tenantId);
    return updated;
  }

  // ─── Vendor / assignee plumbing ──────────────────────────────────────────────

  async assignVendor(id: string, dto: AssignVendorDto, scope: RequestScope, assignedBy: string) {
    await this.findOne(id, scope);

    const vendor = await this.db.queryOne(
      `SELECT id FROM vendors WHERE id = $1 AND tenant_id = $2 AND is_active = true`,
      [dto.vendor_id, scope.tenantId],
    );
    if (!vendor) throw new NotFoundException('Vendor not found');

    await this.db.execute(
      `INSERT INTO vendor_assignments (id, project_id, vendor_id, tenant_id, scope_notes, assigned_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (project_id, vendor_id) DO UPDATE SET removed_at = NULL, scope_notes = $5`,
      [randomUUID(), id, dto.vendor_id, scope.tenantId, dto.scope_notes ?? null, assignedBy],
    );

    return { project_id: id, vendor_id: dto.vendor_id, assigned: true };
  }

  async assignAssignee(id: string, dto: AssignAssigneeDto, scope: RequestScope, assignedBy: string) {
    const project = await this.findOne(id, scope);
    const target = await this.db.queryOne<{ id: string; full_name: string; email: string }>(
      `SELECT id, full_name, email FROM users
        WHERE id = $1 AND tenant_id = $2 AND is_active = true`,
      [dto.user_id, scope.tenantId],
    );
    if (!target) throw new NotFoundException('Assignee not found');

    await this.db.execute(
      `UPDATE projects SET assignee_id = $1 WHERE id = $2 AND tenant_id = $3`,
      [dto.user_id, id, scope.tenantId],
    );

    await this.notifications.send({
      tenantId: scope.tenantId,
      channel: 'in_app',
      recipientUserId: dto.user_id,
      subject: `You were assigned to project "${project.name}"`,
      body: dto.notes ?? 'You have been assigned as the project owner.',
      templateKey: 'project.assignee.assigned',
      relatedEntityType: 'project',
      relatedEntityId: id,
      metadata: { assigned_by: assignedBy },
    });

    return { project_id: id, assignee_id: dto.user_id };
  }

  async removeVendor(projectId: string, vendorId: string, scope: RequestScope) {
    await this.findOne(projectId, scope);
    await this.db.execute(
      `UPDATE vendor_assignments SET removed_at = NOW()
       WHERE project_id = $1 AND vendor_id = $2 AND tenant_id = $3`,
      [projectId, vendorId, scope.tenantId],
    );
  }

  async getTimeline(id: string, scope: RequestScope) {
    await this.findOne(id, scope);
    return this.db.query(
      `SELECT action, actor_email, entity_type, before_state, after_state,
              correlation_id, created_at
       FROM audit_logs
       WHERE entity_type = 'project' AND entity_id = $1 AND tenant_id = $2
       ORDER BY created_at DESC
       LIMIT 200`,
      [id, scope.tenantId],
    );
  }

  async softDelete(id: string, scope: RequestScope) {
    const project = await this.findOne(id, scope);
    if (['in_progress', 'completed'].includes(project.status)) {
      throw new BadRequestException(`Cannot delete a project with status '${project.status}'`);
    }
    await this.db.execute(
      `UPDATE projects SET deleted_at = NOW() WHERE id = $1 AND tenant_id = $2`,
      [id, scope.tenantId],
    );
  }

  // ─── SLA-at-risk recompute ───────────────────────────────────────────────────

  /**
   * Compute and persist sla_at_risk for one project.
   *
   * A project is at risk if any of:
   *   * sla_date is past and status is not terminal
   *   * forecasted_end_date is past and status is not terminal
   *   * any open task is past due (scheduled_date < today)
   *   * status has been on_hold for > 7 days
   *   * has a no-show that's > 24 hours unresolved
   */
  async recomputeSlaAtRisk(projectId: string, tenantId: string): Promise<void> {
    const row = await this.db.queryOne<{
      reasons: string[]; at_risk: boolean;
    }>(
      `WITH p AS (
         SELECT * FROM projects WHERE id = $1 AND tenant_id = $2
       ),
       reasons AS (
         SELECT
           CASE WHEN sla_date < CURRENT_DATE
             AND status NOT IN ('completed','closed','cancelled','opp_closed_lost')
             THEN 'sla_date_past' END AS r1,
           CASE WHEN forecasted_end_date < CURRENT_DATE
             AND status NOT IN ('completed','closed','cancelled','opp_closed_lost')
             THEN 'forecasted_end_past' END AS r2,
           CASE WHEN status = 'on_hold' AND status_changed_at < NOW() - INTERVAL '7 days'
             THEN 'on_hold_too_long' END AS r3
         FROM p
       ),
       overdue_tasks AS (
         SELECT 1 FROM tasks t
         WHERE t.project_id = $1 AND t.tenant_id = $2
           AND t.status IN ('assigned','scheduled','in_progress')
           AND t.scheduled_date IS NOT NULL
           AND t.scheduled_date < CURRENT_DATE
         LIMIT 1
       ),
       stale_no_shows AS (
         SELECT 1 FROM no_shows ns
         WHERE ns.project_id = $1 AND ns.tenant_id = $2
           AND ns.reported_at < NOW() - INTERVAL '24 hours'
         LIMIT 1
       )
       SELECT
         ARRAY_REMOVE(ARRAY[
           (SELECT r1 FROM reasons),
           (SELECT r2 FROM reasons),
           (SELECT r3 FROM reasons),
           CASE WHEN EXISTS(SELECT 1 FROM overdue_tasks) THEN 'overdue_tasks' END,
           CASE WHEN EXISTS(SELECT 1 FROM stale_no_shows) THEN 'stale_no_show' END
         ], NULL) AS reasons,
         EXISTS(
           SELECT 1 FROM reasons WHERE r1 IS NOT NULL OR r2 IS NOT NULL OR r3 IS NOT NULL
         ) OR EXISTS(SELECT 1 FROM overdue_tasks) OR EXISTS(SELECT 1 FROM stale_no_shows) AS at_risk`,
      [projectId, tenantId],
    );

    if (!row) return;
    const reasonText = row.reasons && row.reasons.length > 0 ? row.reasons.join(', ') : null;
    await this.db.execute(
      `UPDATE projects
          SET sla_at_risk = $1, sla_at_risk_reason = $2
        WHERE id = $3 AND tenant_id = $4`,
      [row.at_risk, reasonText, projectId, tenantId],
    );
  }

  /** Recompute SLA flag for every active project in a tenant. Used by scheduler. */
  async recomputeAllSlaAtRisk(tenantId?: string): Promise<number> {
    const rows = await this.db.query<{ id: string; tenant_id: string }>(
      tenantId
        ? `SELECT id, tenant_id FROM projects
            WHERE tenant_id = $1 AND deleted_at IS NULL
              AND status NOT IN ('completed','closed','cancelled','opp_closed_lost')`
        : `SELECT id, tenant_id FROM projects
            WHERE deleted_at IS NULL
              AND status NOT IN ('completed','closed','cancelled','opp_closed_lost')`,
      tenantId ? [tenantId] : [],
    );
    for (const r of rows) await this.recomputeSlaAtRisk(r.id, r.tenant_id);
    return rows.length;
  }

  // ─── Internal helpers ────────────────────────────────────────────────────────

  private assertCustomerScope(project: any, scope: RequestScope) {
    if (scope.customerId && project.customer_id !== scope.customerId) {
      throw new ForbiddenException('Access denied to this project');
    }
  }

  private async notifyStatusChange(
    project: any, fromStatus: string,
    dto: ChangeProjectStatusDto, tenantId: string,
  ): Promise<void> {
    const recipients = new Set<string>();
    if (project.assignee_id) recipients.add(project.assignee_id);

    // Notify the assignee's manager (IL) on cancel / opp_closed_lost
    if (['cancelled','opp_closed_lost'].includes(dto.status) && project.assignee_id) {
      const manager = await this.db.queryOne<{ manager_id: string }>(
        `SELECT manager_id FROM users WHERE id = $1 AND manager_id IS NOT NULL`,
        [project.assignee_id],
      );
      if (manager?.manager_id) recipients.add(manager.manager_id);
    }

    const subject = `Project "${project.name}" → ${dto.status}`;
    const body = `Status moved from ${fromStatus} to ${dto.status}. Reason: ${dto.reason ?? '—'}`;

    for (const userId of recipients) {
      await this.notifications.send({
        tenantId, channel: 'in_app', recipientUserId: userId,
        subject, body,
        templateKey: `project.status.${dto.status}`,
        relatedEntityType: 'project', relatedEntityId: project.id,
      });
    }
  }
}
