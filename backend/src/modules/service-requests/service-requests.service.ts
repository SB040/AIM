import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { EventsService } from '../events/events.service';
import { NotificationsService } from '../notifications/notifications.service';
import { randomUUID } from 'crypto';

export type SrKind = 'support' | 'question' | 'complaint' | 'change_request' | 'other';
export type SrStatus = 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed' | 'cancelled';
export type SrPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface CreateSrDto {
  subject: string; body: string;
  kind?: SrKind; priority?: SrPriority;
  project_id?: string;
}

export interface UpdateSrStatusDto {
  status: SrStatus;
  resolution_notes?: string;
}

export interface AddSrMessageDto {
  body: string;
}

@Injectable()
export class ServiceRequestsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateSrDto, scope: RequestScope, user: JwtPayload) {
    if (!scope.customerId && user.user_type !== 'internal')
      throw new ForbiddenException('Only customer or internal users can create requests');
    if (!dto.subject?.trim() || !dto.body?.trim())
      throw new BadRequestException('subject and body required');

    // Resolve customer_id: customer scope → customer_id; internal → require project
    let customerId = scope.customerId;
    if (!customerId) {
      if (!dto.project_id) throw new BadRequestException('project_id required for internal users');
      const proj = await this.db.queryOne<{ customer_id: string }>(
        `SELECT customer_id FROM projects WHERE id = $1 AND tenant_id = $2`,
        [dto.project_id, scope.tenantId],
      );
      if (!proj) throw new NotFoundException('Project not found');
      customerId = proj.customer_id;
    }

    // Auto-assign to project assignee if known
    let assignedTo: string | null = null;
    if (dto.project_id) {
      const proj = await this.db.queryOne<{ assignee_id: string | null }>(
        `SELECT assignee_id FROM projects WHERE id = $1`, [dto.project_id],
      );
      assignedTo = proj?.assignee_id ?? null;
    }

    const id = randomUUID();
    const [row] = await this.db.query(
      `INSERT INTO service_requests
         (id, tenant_id, customer_id, project_id, raised_by, assigned_to,
          kind, priority, subject, body)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        id, scope.tenantId, customerId, dto.project_id ?? null,
        user.sub, assignedTo,
        dto.kind ?? 'support', dto.priority ?? 'normal',
        dto.subject, dto.body,
      ],
    );

    if (assignedTo) {
      await this.notifications.send({
        tenantId: scope.tenantId, channel: 'in_app',
        recipientUserId: assignedTo,
        subject: `[${dto.priority ?? 'normal'}] ${dto.subject}`,
        body: dto.body.slice(0, 240),
        templateKey: 'service_request.assigned',
        relatedEntityType: 'service_request', relatedEntityId: id,
      });
    }

    await this.events.emit({
      type: 'aim.service_request.created.v1',
      aggregateType: 'service_request', aggregateId: id,
      tenantId: scope.tenantId, producedBy: user.sub,
      payload: row,
    });
    return row;
  }

  async list(
    scope: RequestScope,
    filters: { status?: SrStatus; project_id?: string; assigned_to?: string } = {},
    page = 1, limit = 25,
  ) {
    const conditions = ['sr.tenant_id = $1'];
    const params: unknown[] = [scope.tenantId];
    let idx = 2;
    if (scope.customerId) { conditions.push(`sr.customer_id = $${idx++}`); params.push(scope.customerId); }
    if (filters.status)        { conditions.push(`sr.status = $${idx++}`); params.push(filters.status); }
    if (filters.project_id)    { conditions.push(`sr.project_id = $${idx++}`); params.push(filters.project_id); }
    if (filters.assigned_to)   { conditions.push(`sr.assigned_to = $${idx++}`); params.push(filters.assigned_to); }

    const where = conditions.join(' AND ');
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const offset = (safePage - 1) * safeLimit;

    const [{ total }] = await this.db.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM service_requests sr WHERE ${where}`, params,
    );
    const rows = await this.db.query(
      `SELECT sr.*, p.name AS project_name,
              raised.full_name AS raised_by_name,
              assigned.full_name AS assigned_to_name
         FROM service_requests sr
    LEFT JOIN projects p     ON p.id = sr.project_id
         JOIN users raised   ON raised.id = sr.raised_by
    LEFT JOIN users assigned ON assigned.id = sr.assigned_to
        WHERE ${where}
     ORDER BY
       CASE sr.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,
       sr.created_at DESC
        LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, safeLimit, offset],
    );
    return {
      items: rows,
      pagination: { page: safePage, limit: safeLimit,
        total: parseInt(total), pages: Math.ceil(parseInt(total)/safeLimit) },
    };
  }

  async findOne(id: string, scope: RequestScope) {
    const sr = await this.db.queryOne(
      `SELECT sr.*, p.name AS project_name
         FROM service_requests sr
    LEFT JOIN projects p ON p.id = sr.project_id
        WHERE sr.id = $1 AND sr.tenant_id = $2
          AND ($3::uuid IS NULL OR sr.customer_id = $3::uuid)`,
      [id, scope.tenantId, scope.customerId ?? null],
    );
    if (!sr) throw new NotFoundException('Service request not found');
    return sr;
  }

  async listMessages(id: string, scope: RequestScope) {
    await this.findOne(id, scope);
    return this.db.query(
      `SELECT m.id, m.author_id, m.author_type, m.body, m.created_at,
              u.full_name AS author_name
         FROM service_request_messages m
         JOIN users u ON u.id = m.author_id
        WHERE m.service_request_id = $1 AND m.tenant_id = $2
     ORDER BY m.created_at ASC`,
      [id, scope.tenantId],
    );
  }

  async addMessage(id: string, dto: AddSrMessageDto, scope: RequestScope, user: JwtPayload) {
    if (!dto.body?.trim()) throw new BadRequestException('body required');
    const sr = await this.findOne(id, scope);
    const msgId = randomUUID();
    await this.db.execute(
      `INSERT INTO service_request_messages
         (id, tenant_id, service_request_id, author_id, author_type, body)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [msgId, scope.tenantId, id, user.sub, user.user_type, dto.body],
    );

    // Notify the other side.
    const recipient = user.user_type === 'customer' ? sr.assigned_to : sr.raised_by;
    if (recipient) {
      await this.notifications.send({
        tenantId: scope.tenantId, channel: 'in_app',
        recipientUserId: recipient,
        subject: `New reply on "${sr.subject}"`,
        body: dto.body.slice(0, 240),
        templateKey: 'service_request.reply',
        relatedEntityType: 'service_request', relatedEntityId: id,
      });
    }
    return { id: msgId };
  }

  async updateStatus(id: string, dto: UpdateSrStatusDto, scope: RequestScope, user: JwtPayload) {
    if (user.user_type !== 'internal' && dto.status !== 'closed')
      throw new ForbiddenException('Only internal users may change status');
    const sr = await this.findOne(id, scope);
    await this.db.execute(
      `UPDATE service_requests
          SET status = $1,
              resolution_notes = COALESCE($2, resolution_notes),
              resolved_at = CASE WHEN $1 IN ('resolved','closed','cancelled')
                                 THEN COALESCE(resolved_at, NOW()) ELSE resolved_at END
        WHERE id = $3 AND tenant_id = $4`,
      [dto.status, dto.resolution_notes ?? null, id, scope.tenantId],
    );
    if (sr.raised_by) {
      await this.notifications.send({
        tenantId: scope.tenantId, channel: 'in_app',
        recipientUserId: sr.raised_by,
        subject: `Service request ${dto.status}: ${sr.subject}`,
        body: dto.resolution_notes ?? '',
        templateKey: `service_request.${dto.status}`,
        relatedEntityType: 'service_request', relatedEntityId: id,
      });
    }
    await this.events.emit({
      type: `aim.service_request.${dto.status}.v1`,
      aggregateType: 'service_request', aggregateId: id,
      tenantId: scope.tenantId, producedBy: user.sub, payload: { resolution_notes: dto.resolution_notes },
    });
    return { id, status: dto.status };
  }
}
