import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { EventsService } from '../events/events.service';
import { NotificationsService } from '../notifications/notifications.service';
import { randomUUID } from 'crypto';

export interface CreateAmendmentDto {
  project_id: string;
  work_order_id?: string;
  reason: string;
  delta_devices?: number;
  delta_vehicles?: number;
  delta_cost_cents?: number;
  payload?: Record<string, unknown>;
}

export interface DecideAmendmentDto {
  decision: 'approve' | 'reject';
  notes?: string;
}

@Injectable()
export class ScopeAmendmentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateAmendmentDto, scope: RequestScope, initiator: string) {
    if (!dto.reason?.trim()) throw new BadRequestException('reason required');
    const project = await this.db.queryOne(
      `SELECT id, name, assignee_id FROM projects
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [dto.project_id, scope.tenantId],
    );
    if (!project) throw new NotFoundException('Project not found');

    const id = randomUUID();
    const [row] = await this.db.query(
      `INSERT INTO scope_amendments
         (id, tenant_id, project_id, work_order_id, initiated_by, reason,
          delta_devices, delta_vehicles, delta_cost_cents, payload, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'submitted')
       RETURNING *`,
      [
        id, scope.tenantId, dto.project_id, dto.work_order_id ?? null,
        initiator, dto.reason,
        dto.delta_devices ?? 0, dto.delta_vehicles ?? 0,
        dto.delta_cost_cents ?? 0,
        JSON.stringify(dto.payload ?? {}),
      ],
    );

    if (project.assignee_id && project.assignee_id !== initiator) {
      await this.notifications.send({
        tenantId: scope.tenantId, channel: 'in_app',
        recipientUserId: project.assignee_id,
        subject: `Scope amendment submitted on "${project.name}"`,
        body: `${dto.reason} (Δdevices=${dto.delta_devices ?? 0}, Δvehicles=${dto.delta_vehicles ?? 0})`,
        templateKey: 'scope_amendment.submitted',
        relatedEntityType: 'scope_amendment', relatedEntityId: id,
      });
    }
    await this.events.emit({
      type: 'aim.scope_amendment.submitted.v1',
      aggregateType: 'scope_amendment', aggregateId: id,
      tenantId: scope.tenantId, producedBy: initiator,
      payload: row,
    });
    return row;
  }

  async decide(id: string, dto: DecideAmendmentDto, scope: RequestScope, actor: string) {
    const am = await this.db.queryOne<{ id: string; status: string; project_id: string; work_order_id: string | null;
                                        delta_cost_cents: number; initiated_by: string }>(
      `SELECT id, status, project_id, work_order_id, delta_cost_cents, initiated_by
         FROM scope_amendments WHERE id = $1 AND tenant_id = $2`,
      [id, scope.tenantId],
    );
    if (!am) throw new NotFoundException('Amendment not found');
    if (am.status !== 'submitted') throw new BadRequestException(`Amendment is ${am.status}`);
    if (scope.userType !== 'internal') throw new ForbiddenException('Only internal users can decide amendments');

    const newStatus = dto.decision === 'approve' ? 'approved' : 'rejected';

    await this.db.execute(
      `UPDATE scope_amendments
          SET status = $1, approved_by = $2, approved_at = NOW(),
              rejection_reason = CASE WHEN $1 = 'rejected' THEN $3 ELSE rejection_reason END
        WHERE id = $4 AND tenant_id = $5`,
      [newStatus, actor, dto.notes ?? null, id, scope.tenantId],
    );

    await this.notifications.send({
      tenantId: scope.tenantId, channel: 'in_app',
      recipientUserId: am.initiated_by,
      subject: `Scope amendment ${newStatus}`,
      body: dto.notes ?? '',
      templateKey: `scope_amendment.${newStatus}`,
      relatedEntityType: 'scope_amendment', relatedEntityId: id,
    });

    await this.events.emit({
      type: `aim.scope_amendment.${newStatus}.v1`,
      aggregateType: 'scope_amendment', aggregateId: id,
      tenantId: scope.tenantId, producedBy: actor,
      payload: { work_order_id: am.work_order_id, delta_cost_cents: am.delta_cost_cents },
    });

    // If approved + has WO, signal Coupa to amend the existing PO.
    if (newStatus === 'approved' && am.work_order_id) {
      await this.events.emit({
        type: 'aim.work_order.po_amend_requested.v1',
        aggregateType: 'work_order', aggregateId: am.work_order_id,
        tenantId: scope.tenantId, producedBy: actor,
        payload: { amendment_id: id, delta_cost_cents: am.delta_cost_cents },
      });
    }

    return { id, status: newStatus };
  }

  async apply(id: string, scope: RequestScope, actor: string) {
    const am = await this.db.queryOne<{ id: string; status: string; project_id: string;
                                        delta_devices: number; delta_vehicles: number }>(
      `SELECT id, status, project_id, delta_devices, delta_vehicles
         FROM scope_amendments WHERE id = $1 AND tenant_id = $2`,
      [id, scope.tenantId],
    );
    if (!am) throw new NotFoundException('Amendment not found');
    if (am.status !== 'approved') throw new BadRequestException(`Amendment must be approved (is ${am.status})`);

    await this.db.execute(
      `UPDATE scope_amendments
          SET status = 'applied', applied_at = NOW()
        WHERE id = $1 AND tenant_id = $2`,
      [id, scope.tenantId],
    );

    // Project counters get updated by the existing tasks/vehicles flows; we
    // emit an event so downstream listeners (snapshots / reporting) can react.
    await this.events.emit({
      type: 'aim.scope_amendment.applied.v1',
      aggregateType: 'scope_amendment', aggregateId: id,
      tenantId: scope.tenantId, producedBy: actor,
      payload: { project_id: am.project_id, delta_devices: am.delta_devices, delta_vehicles: am.delta_vehicles },
    });
    return { id, status: 'applied' };
  }

  async list(scope: RequestScope, filters: { project_id?: string; status?: string } = {}) {
    const conditions = ['a.tenant_id = $1'];
    const params: unknown[] = [scope.tenantId];
    let idx = 2;
    if (filters.project_id) { conditions.push(`a.project_id = $${idx++}`); params.push(filters.project_id); }
    if (filters.status)     { conditions.push(`a.status = $${idx++}`); params.push(filters.status); }
    return this.db.query(
      `SELECT a.*, p.name AS project_name, u.full_name AS initiated_by_name
         FROM scope_amendments a
         JOIN projects p ON p.id = a.project_id
    LEFT JOIN users u    ON u.id = a.initiated_by
        WHERE ${conditions.join(' AND ')}
     ORDER BY a.created_at DESC LIMIT 200`,
      params,
    );
  }
}
