import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { EventsService } from '../events/events.service';
import { NotificationsService } from '../notifications/notifications.service';
import { randomUUID } from 'crypto';

export interface CreateEscalationDto {
  reason_code: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  summary: string;
  project_id?: string;
  work_order_id?: string;
  task_id?: string;
  no_show_id?: string;
  raised_to_user_id?: string;
}

export interface ResolveEscalationDto {
  resolution_notes: string;
  status?: 'resolved' | 'dismissed';
}

@Injectable()
export class EscalationsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateEscalationDto, scope: RequestScope, raisedBy: string) {
    if (!dto.summary?.trim()) throw new BadRequestException('summary is required');

    // Default raised_to: project assignee's manager (the IL).
    let raisedTo = dto.raised_to_user_id ?? null;
    if (!raisedTo && dto.project_id) {
      const r = await this.db.queryOne<{ manager_id: string | null }>(
        `SELECT u.manager_id
           FROM projects p
      LEFT JOIN users u ON u.id = p.assignee_id
          WHERE p.id = $1 AND p.tenant_id = $2`,
        [dto.project_id, scope.tenantId],
      );
      raisedTo = r?.manager_id ?? null;
    }

    const id = randomUUID();
    const [row] = await this.db.query(
      `INSERT INTO escalations
         (id, tenant_id, project_id, work_order_id, task_id, no_show_id,
          reason_code, severity, summary, raised_to_user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        id, scope.tenantId, dto.project_id ?? null, dto.work_order_id ?? null,
        dto.task_id ?? null, dto.no_show_id ?? null,
        dto.reason_code, dto.severity ?? 'medium', dto.summary, raisedTo,
      ],
    );

    if (raisedTo) {
      await this.notifications.send({
        tenantId: scope.tenantId, channel: 'in_app',
        recipientUserId: raisedTo,
        subject: `Escalation: ${dto.reason_code}`,
        body: dto.summary,
        templateKey: `escalation.${dto.reason_code}`,
        relatedEntityType: 'escalation', relatedEntityId: id,
      });
    }

    await this.events.emit({
      type: 'aim.escalation.raised.v1',
      aggregateType: 'escalation', aggregateId: id,
      tenantId: scope.tenantId, producedBy: raisedBy,
      payload: row,
    });
    return row;
  }

  async list(scope: RequestScope, filters: { status?: string; project_id?: string } = {}) {
    const conditions = ['e.tenant_id = $1'];
    const params: unknown[] = [scope.tenantId];
    let idx = 2;
    if (filters.status)     { conditions.push(`e.status = $${idx++}`); params.push(filters.status); }
    if (filters.project_id) { conditions.push(`e.project_id = $${idx++}`); params.push(filters.project_id); }

    return this.db.query(
      `SELECT e.*, p.name AS project_name, u.full_name AS raised_to_name
         FROM escalations e
    LEFT JOIN projects p ON p.id = e.project_id
    LEFT JOIN users    u ON u.id = e.raised_to_user_id
        WHERE ${conditions.join(' AND ')}
     ORDER BY
       CASE e.severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
       e.created_at DESC
        LIMIT 200`,
      params,
    );
  }

  async resolve(id: string, dto: ResolveEscalationDto, scope: RequestScope, actor: string) {
    const esc = await this.db.queryOne<{ id: string; status: string; raised_to_user_id: string | null }>(
      `SELECT id, status, raised_to_user_id FROM escalations
        WHERE id = $1 AND tenant_id = $2`,
      [id, scope.tenantId],
    );
    if (!esc) throw new NotFoundException('Escalation not found');
    if (esc.status !== 'open' && esc.status !== 'acknowledged')
      throw new BadRequestException(`Escalation is ${esc.status}`);
    if (esc.raised_to_user_id && esc.raised_to_user_id !== actor) {
      // Allow any internal user to resolve, but the assignee is preferred.
    }

    const status = dto.status ?? 'resolved';
    await this.db.execute(
      `UPDATE escalations
          SET status = $1, resolution_notes = $2, resolved_by = $3, resolved_at = NOW()
        WHERE id = $4 AND tenant_id = $5`,
      [status, dto.resolution_notes, actor, id, scope.tenantId],
    );
    await this.events.emit({
      type: `aim.escalation.${status}.v1`,
      aggregateType: 'escalation', aggregateId: id,
      tenantId: scope.tenantId, producedBy: actor,
      payload: { resolution_notes: dto.resolution_notes },
    });
    void ForbiddenException; // explicit import retention
    return { id, status };
  }

  /**
   * Sweep no_shows older than 24 hours that don't already have an escalation
   * and create one. Idempotent — guarded by uniqueness on (tenant, no_show_id).
   */
  async sweepStaleNoShows(): Promise<number> {
    const stale = await this.db.query<{
      no_show_id: string; tenant_id: string; project_id: string;
      task_id: string; vendor_name: string; reason: string; reported_at: Date;
    }>(
      `SELECT ns.id AS no_show_id, ns.tenant_id, ns.project_id, ns.task_id,
              v.name AS vendor_name, ns.reason, ns.reported_at
         FROM no_shows ns
         JOIN vendors  v ON v.id = ns.vendor_id
        WHERE ns.reported_at < NOW() - INTERVAL '24 hours'
          AND NOT EXISTS (
            SELECT 1 FROM escalations e
             WHERE e.no_show_id = ns.id AND e.tenant_id = ns.tenant_id
          )`,
    );

    for (const ns of stale) {
      // Find the IL (manager of the project's assignee) to route to.
      const il = await this.db.queryOne<{ manager_id: string | null }>(
        `SELECT u.manager_id
           FROM projects p
      LEFT JOIN users u ON u.id = p.assignee_id
          WHERE p.id = $1`,
        [ns.project_id],
      );
      await this.db.execute(
        `INSERT INTO escalations
           (id, tenant_id, project_id, task_id, no_show_id,
            reason_code, severity, summary, raised_to_user_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          randomUUID(), ns.tenant_id, ns.project_id, ns.task_id, ns.no_show_id,
          'no_show_24h_unresolved', 'high',
          `No-show by ${ns.vendor_name} unresolved for >24h: ${ns.reason}`,
          il?.manager_id ?? null,
        ],
      );
    }
    return stale.length;
  }
}
