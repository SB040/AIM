import {
  Injectable, NotFoundException, BadRequestException, ConflictException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { EventsService } from '../events/events.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreateWorkOrderDto, UpdateWorkOrderDto, AssignWorkOrderVendorDto,
  ChangeWorkOrderStatusDto, WorkOrderListQueryDto, WorkOrderStatus,
} from './dto/work-order.dto';
import { randomUUID } from 'crypto';

const VALID_TRANSITIONS: Record<WorkOrderStatus, WorkOrderStatus[]> = {
  draft:         ['po_pending','cancelled'],
  po_pending:    ['po_approved','po_rejected','cancelled'],
  po_approved:   ['in_progress','cancelled'],
  in_progress:   ['completed','cancelled'],
  completed:     [],
  cancelled:     [],
  po_rejected:   ['po_pending','cancelled'],
};

@Injectable()
export class WorkOrdersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateWorkOrderDto, scope: RequestScope, createdBy: string) {
    const project = await this.db.queryOne(
      `SELECT id, tenant_id FROM projects
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [dto.project_id, scope.tenantId],
    );
    if (!project) throw new NotFoundException('Project not found');

    const id = randomUUID();
    const wo = await this.db.transaction(async (client) => {
      const result = await client.query(
        `INSERT INTO work_orders
           (id, tenant_id, project_id, code, name, scope_notes,
            site_name, site_address, target_start_date, target_end_date,
            created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          id, scope.tenantId, dto.project_id, dto.code, dto.name,
          dto.scope_notes ?? null, dto.site_name ?? null, dto.site_address ?? null,
          dto.target_start_date ?? null, dto.target_end_date ?? null,
          createdBy,
        ],
      ).catch((e: { code?: string; message: string }) => {
        if (e.code === '23505') throw new ConflictException(`WO code ${dto.code} already exists`);
        throw e;
      });

      if (dto.task_ids?.length) {
        await client.query(
          `UPDATE tasks SET work_order_id = $1
            WHERE tenant_id = $2 AND project_id = $3 AND id = ANY($4::uuid[])`,
          [id, scope.tenantId, dto.project_id, dto.task_ids],
        );
      }
      await this.refreshCounts(client, id);
      const [final] = (await client.query(
        `SELECT * FROM work_orders WHERE id = $1`, [id],
      )).rows;
      return final;
    });

    await this.events.emit({
      type: 'aim.work_order.created.v1',
      aggregateType: 'work_order', aggregateId: id,
      tenantId: scope.tenantId, payload: wo, producedBy: createdBy,
    });
    return wo;
  }

  async findAll(q: WorkOrderListQueryDto, scope: RequestScope) {
    const page = Math.max(1, q.page ?? 1);
    const limit = Math.min(100, Math.max(1, q.limit ?? 25));
    const offset = (page - 1) * limit;

    const conditions = ['wo.tenant_id = $1','wo.deleted_at IS NULL'];
    const params: unknown[] = [scope.tenantId];
    let idx = 2;

    if (scope.vendorId)  { conditions.push(`wo.vendor_id = $${idx++}`); params.push(scope.vendorId); }
    if (q.project_id)    { conditions.push(`wo.project_id = $${idx++}`); params.push(q.project_id); }
    if (q.vendor_id && !scope.vendorId) {
      conditions.push(`wo.vendor_id = $${idx++}`); params.push(q.vendor_id);
    }
    if (q.status)        { conditions.push(`wo.status = $${idx++}`); params.push(q.status); }

    const where = conditions.join(' AND ');

    const [{ total }] = await this.db.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM work_orders wo WHERE ${where}`, params,
    );
    const rows = await this.db.query(
      `SELECT wo.*, p.name AS project_name, v.name AS vendor_name
         FROM work_orders wo
         JOIN projects p ON p.id = wo.project_id
    LEFT JOIN vendors  v ON v.id = wo.vendor_id
        WHERE ${where}
     ORDER BY wo.created_at DESC
        LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset],
    );
    return {
      items: rows,
      pagination: { page, limit, total: parseInt(total), pages: Math.ceil(parseInt(total)/limit) },
    };
  }

  async findOne(id: string, scope: RequestScope) {
    const wo = await this.db.queryOne(
      `SELECT wo.*, p.name AS project_name, v.name AS vendor_name
         FROM work_orders wo
         JOIN projects p ON p.id = wo.project_id
    LEFT JOIN vendors  v ON v.id = wo.vendor_id
        WHERE wo.id = $1 AND wo.tenant_id = $2 AND wo.deleted_at IS NULL`,
      [id, scope.tenantId],
    );
    if (!wo) throw new NotFoundException('Work order not found');
    if (scope.vendorId && wo.vendor_id !== scope.vendorId)
      throw new NotFoundException('Work order not found');
    return wo;
  }

  async update(id: string, dto: UpdateWorkOrderDto, scope: RequestScope) {
    const wo = await this.findOne(id, scope);
    if (['completed','cancelled'].includes(wo.status))
      throw new BadRequestException(`Cannot edit a ${wo.status} work order`);

    const [updated] = await this.db.query(
      `UPDATE work_orders SET
         name = COALESCE($1, name),
         scope_notes = COALESCE($2, scope_notes),
         site_name = COALESCE($3, site_name),
         site_address = COALESCE($4, site_address),
         target_start_date = COALESCE($5, target_start_date),
         target_end_date = COALESCE($6, target_end_date)
       WHERE id = $7 AND tenant_id = $8
       RETURNING *`,
      [dto.name, dto.scope_notes, dto.site_name, dto.site_address,
       dto.target_start_date, dto.target_end_date, id, scope.tenantId],
    );
    return updated;
  }

  async assignVendor(id: string, dto: AssignWorkOrderVendorDto, scope: RequestScope, actor: string) {
    const wo = await this.findOne(id, scope);
    if (['completed','cancelled'].includes(wo.status))
      throw new BadRequestException(`Cannot assign vendor on a ${wo.status} WO`);

    const vendor = await this.db.queryOne(
      `SELECT id, name FROM vendors
        WHERE id = $1 AND tenant_id = $2 AND is_active = true`,
      [dto.vendor_id, scope.tenantId],
    );
    if (!vendor) throw new NotFoundException('Vendor not found');

    const result = await this.db.transaction(async (client) => {
      const [updated] = (await client.query(
        `UPDATE work_orders
            SET vendor_id = $1, status = 'po_pending', status_changed_at = NOW()
          WHERE id = $2 AND tenant_id = $3
        RETURNING *`,
        [dto.vendor_id, id, scope.tenantId],
      )).rows;

      await client.query(
        `UPDATE tasks SET vendor_id = $1
          WHERE work_order_id = $2 AND tenant_id = $3
            AND vendor_id IS NULL`,
        [dto.vendor_id, id, scope.tenantId],
      );

      // Upsert vendor_assignments row for the parent project (idempotent)
      await client.query(
        `INSERT INTO vendor_assignments
           (id, project_id, vendor_id, tenant_id, scope_notes, assigned_by)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (project_id, vendor_id)
         DO UPDATE SET removed_at = NULL, assigned_at = NOW()`,
        [randomUUID(), updated.project_id, dto.vendor_id,
         scope.tenantId, `via WO ${updated.code}`, actor],
      );
      return updated;
    });

    // Fire event — Coupa module listens and drafts a PO.
    await this.events.emit({
      type: 'aim.work_order.vendor_assigned.v1',
      aggregateType: 'work_order', aggregateId: id,
      tenantId: scope.tenantId, producedBy: actor,
      payload: {
        work_order_id: id,
        project_id: result.project_id,
        vendor_id: dto.vendor_id,
        vendor_name: vendor.name,
        code: result.code,
      },
    });

    // Notify vendor users (best-effort, batched lookup)
    const vendorUsers = await this.db.query<{ id: string }>(
      `SELECT id FROM users
        WHERE tenant_id = $1 AND vendor_id = $2 AND is_active = true`,
      [scope.tenantId, dto.vendor_id],
    );
    for (const u of vendorUsers) {
      await this.notifications.send({
        tenantId: scope.tenantId,
        channel: 'in_app',
        recipientUserId: u.id,
        subject: `New Work Order assigned: ${result.code}`,
        body: `You've been assigned "${result.name}". PO is being drafted in Coupa — scheduling unlocks once approved.`,
        templateKey: 'work_order.assigned',
        relatedEntityType: 'work_order', relatedEntityId: id,
      });
    }

    return result;
  }

  async changeStatus(id: string, dto: ChangeWorkOrderStatusDto, scope: RequestScope, actor: string) {
    const wo = await this.findOne(id, scope);
    const allowed = VALID_TRANSITIONS[wo.status as WorkOrderStatus] ?? [];
    if (!allowed.includes(dto.status))
      throw new BadRequestException(
        `Cannot transition WO from '${wo.status}' to '${dto.status}'. Allowed: ${allowed.join(', ') || 'none'}`);

    if (dto.status === 'cancelled' && !dto.reason?.trim())
      throw new BadRequestException('A reason is required when cancelling a WO.');

    const [updated] = await this.db.query(
      `UPDATE work_orders
          SET status = $1,
              status_reason = COALESCE($2, status_reason),
              status_changed_at = NOW(),
              cancelled_at = CASE WHEN $1 = 'cancelled' THEN NOW() ELSE cancelled_at END,
              cancelled_by = CASE WHEN $1 = 'cancelled' THEN $3::uuid ELSE cancelled_by END
        WHERE id = $4 AND tenant_id = $5
      RETURNING *`,
      [dto.status, dto.reason ?? null, actor, id, scope.tenantId],
    );

    await this.events.emit({
      type: `aim.work_order.${dto.status}.v1`,
      aggregateType: 'work_order', aggregateId: id,
      tenantId: scope.tenantId, producedBy: actor,
      payload: { from: wo.status, to: dto.status, reason: dto.reason ?? null },
    });
    return updated;
  }

  /** Called by Coupa webhook / event handler. */
  async markPoApproved(
    id: string, scope: RequestScope,
    coupaPoNumber: string, coupaStatus: string,
  ) {
    const wo = await this.findOne(id, scope);
    if (wo.status !== 'po_pending')
      throw new BadRequestException(`WO is ${wo.status}; expected po_pending`);

    const [updated] = await this.db.query(
      `UPDATE work_orders
          SET status = 'po_approved',
              coupa_po_number = $1, coupa_po_status = $2,
              coupa_approved_at = NOW(),
              status_changed_at = NOW()
        WHERE id = $3 AND tenant_id = $4
      RETURNING *`,
      [coupaPoNumber, coupaStatus, id, scope.tenantId],
    );
    await this.events.emit({
      type: 'aim.work_order.po_approved.v1',
      aggregateType: 'work_order', aggregateId: id,
      tenantId: scope.tenantId,
      payload: { coupa_po_number: coupaPoNumber },
    });
    return updated;
  }

  private async refreshCounts(client: { query: Function }, woId: string) {
    await client.query(
      `UPDATE work_orders wo
         SET vehicle_count = COALESCE((
               SELECT COUNT(DISTINCT t.vehicle_id) FROM tasks t
                WHERE t.work_order_id = wo.id), 0),
             task_count    = COALESCE((
               SELECT COUNT(*) FROM tasks t
                WHERE t.work_order_id = wo.id), 0),
             completed_tasks = COALESCE((
               SELECT COUNT(*) FROM tasks t
                WHERE t.work_order_id = wo.id AND t.status = 'completed'), 0)
       WHERE wo.id = $1`,
      [woId],
    );
  }
}
