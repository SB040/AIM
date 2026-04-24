import {
  Injectable, NotFoundException, BadRequestException, ConflictException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { randomUUID } from 'crypto';

@Injectable()
export class BillingService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * Generate billing summary for a vendor on a project.
   * All amounts are calculated server-side from actual task records.
   * This is the deterministic calculation — vendor cannot alter the amounts.
   */
  async generateSummary(projectId: string, vendorId: string, scope: RequestScope, generatedBy: string) {
    // Validate project and vendor assignment
    const assignment = await this.db.queryOne(
      `SELECT va.id FROM vendor_assignments va
       WHERE va.project_id = $1 AND va.vendor_id = $2 AND va.tenant_id = $3 AND va.removed_at IS NULL`,
      [projectId, vendorId, scope.tenantId],
    );
    if (!assignment) throw new BadRequestException('Vendor is not assigned to this project');

    // Get active pricing for this vendor
    const pricing = await this.db.queryOne<{
      id: string; install_cost_cents: number;
      uninstall_cost_cents: number; no_show_cost_cents: number; currency: string;
    }>(
      `SELECT id, install_cost_cents, uninstall_cost_cents, no_show_cost_cents, currency
       FROM vendor_pricing
       WHERE vendor_id = $1 AND effective_to IS NULL
       ORDER BY effective_from DESC LIMIT 1`,
      [vendorId],
    );
    if (!pricing) throw new BadRequestException('No active pricing found for this vendor');

    // Count completed tasks by type — explicit SQL, no ORM magic
    const counts = await this.db.queryOne<{
      install_count: string; uninstall_count: string; no_show_count: string;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE t.type = 'install'   AND t.status = 'completed') AS install_count,
         COUNT(*) FILTER (WHERE t.type = 'uninstall' AND t.status = 'completed') AS uninstall_count,
         COUNT(*) FILTER (WHERE t.status = 'no_show')                            AS no_show_count
       FROM tasks t
       WHERE t.project_id = $1 AND t.vendor_id = $2 AND t.tenant_id = $3 AND t.deleted_at IS NULL`,
      [projectId, vendorId, scope.tenantId],
    );

    const installCount    = parseInt(counts!.install_count);
    const uninstallCount  = parseInt(counts!.uninstall_count);
    const noShowCount     = parseInt(counts!.no_show_count);

    const subtotalInstalls   = installCount   * pricing.install_cost_cents;
    const subtotalUninstalls = uninstallCount * pricing.uninstall_cost_cents;
    const subtotalNoShows    = noShowCount    * pricing.no_show_cost_cents;
    const totalAmountCents   = subtotalInstalls + subtotalUninstalls + subtotalNoShows;

    // Check for existing summary (update draft, reject if already submitted)
    const existing = await this.db.queryOne<{ id: string; status: string }>(
      `SELECT id, status FROM billing_summaries WHERE project_id = $1 AND vendor_id = $2`,
      [projectId, vendorId],
    );
    if (existing && existing.status !== 'draft') {
      throw new ConflictException(`Billing summary already ${existing.status} and cannot be regenerated`);
    }

    let summaryId: string;

    if (existing) {
      summaryId = existing.id;
      await this.db.execute(
        `UPDATE billing_summaries SET
           install_count=$1, uninstall_count=$2, no_show_count=$3,
           install_cost_cents=$4, uninstall_cost_cents=$5, no_show_cost_cents=$6,
           total_amount_cents=$7, vendor_pricing_id=$8
         WHERE id=$9`,
        [installCount, uninstallCount, noShowCount,
         pricing.install_cost_cents, pricing.uninstall_cost_cents, pricing.no_show_cost_cents,
         totalAmountCents, pricing.id, summaryId],
      );
    } else {
      summaryId = randomUUID();
      await this.db.execute(
        `INSERT INTO billing_summaries
           (id, tenant_id, project_id, vendor_id, status,
            install_count, uninstall_count, no_show_count,
            install_cost_cents, uninstall_cost_cents, no_show_cost_cents,
            total_amount_cents, currency, vendor_pricing_id)
         VALUES ($1,$2,$3,$4,'draft',$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [summaryId, scope.tenantId, projectId, vendorId,
         installCount, uninstallCount, noShowCount,
         pricing.install_cost_cents, pricing.uninstall_cost_cents, pricing.no_show_cost_cents,
         totalAmountCents, pricing.currency, pricing.id],
      );
    }

    // (Re)generate line items
    await this.db.execute(`DELETE FROM billing_line_items WHERE billing_summary_id = $1`, [summaryId]);
    await this.generateLineItems(summaryId, projectId, vendorId, scope.tenantId, pricing);

    return this.findOne(summaryId, scope);
  }

  async findAll(scope: RequestScope, filters: { project_id?: string; status?: string } = {}) {
    const conditions = ['bs.tenant_id = $1'];
    const params: unknown[] = [scope.tenantId];
    let idx = 2;

    if (scope.vendorId) { conditions.push(`bs.vendor_id = $${idx++}`); params.push(scope.vendorId); }
    if (filters.project_id) { conditions.push(`bs.project_id = $${idx++}`); params.push(filters.project_id); }
    if (filters.status) { conditions.push(`bs.status = $${idx++}`); params.push(filters.status); }

    return this.db.query(
      `SELECT bs.*, p.name AS project_name, v.name AS vendor_name
       FROM billing_summaries bs
       JOIN projects p ON p.id = bs.project_id
       JOIN vendors v  ON v.id = bs.vendor_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY bs.created_at DESC`,
      params,
    );
  }

  async findOne(id: string, scope: RequestScope) {
    const bs = await this.db.queryOne<{
      status: string;
      vendor_id: string;
      [key: string]: any;
    }>(
      `SELECT bs.*, p.name AS project_name, v.name AS vendor_name
       FROM billing_summaries bs
       JOIN projects p ON p.id = bs.project_id
       JOIN vendors v  ON v.id = bs.vendor_id
       WHERE bs.id = $1 AND bs.tenant_id = $2`,
      [id, scope.tenantId],
    );
    if (!bs) throw new NotFoundException('Billing summary not found');
    if (scope.vendorId && bs.vendor_id !== scope.vendorId) {
      throw new NotFoundException('Billing summary not found');
    }

    const lineItems = await this.db.query(
      `SELECT * FROM billing_line_items WHERE billing_summary_id = $1 ORDER BY created_at ASC`,
      [id],
    );
    return { ...bs, line_items: lineItems };
  }

  async submit(id: string, scope: RequestScope, submittedBy: string) {
    const bs = await this.findOne(id, scope);
    if (bs.status !== 'draft') throw new BadRequestException(`Cannot submit billing summary with status '${bs.status}'`);

    const [updated] = await this.db.query(
      `UPDATE billing_summaries SET status='submitted', submitted_by=$1, submitted_at=NOW()
       WHERE id=$2 RETURNING *`,
      [submittedBy, id],
    );
    return updated;
  }

  async approve(id: string, scope: RequestScope, approvedBy: string) {
    const bs = await this.findOne(id, scope);
    if (bs.status !== 'submitted') throw new BadRequestException(`Cannot approve billing summary with status '${bs.status}'`);

    const [updated] = await this.db.query(
      `UPDATE billing_summaries SET status='submitted', approved_by=$1, approved_at=NOW()
       WHERE id=$2 RETURNING *`,
      [approvedBy, id],
    );
    return updated;
  }

  private async generateLineItems(
    summaryId: string, projectId: string, vendorId: string, tenantId: string,
    pricing: { install_cost_cents: number; uninstall_cost_cents: number; no_show_cost_cents: number; currency: string },
  ) {
    // Install lines
    const installs = await this.db.query(
      `SELECT t.id AS task_id, v.vin, t.device_serial, t.device_type_code
       FROM tasks t JOIN vehicles v ON v.id = t.vehicle_id
       WHERE t.project_id=$1 AND t.vendor_id=$2 AND t.type='install' AND t.status='completed' AND t.deleted_at IS NULL`,
      [projectId, vendorId],
    );
    for (const row of installs) {
      await this.db.execute(
        `INSERT INTO billing_line_items (id, billing_summary_id, tenant_id, task_id, line_type, description, vehicle_vin, device_serial, device_type_code, unit_cost_cents, quantity, line_total_cents, currency)
         VALUES ($1,$2,$3,$4,'install',$5,$6,$7,$8,$9,1,$9,$10)`,
        [randomUUID(), summaryId, tenantId, row.task_id,
         `Install ${row.device_type_code} on ${row.vin}`,
         row.vin, row.device_serial, row.device_type_code,
         pricing.install_cost_cents, pricing.currency],
      );
    }

    // Uninstall lines
    const uninstalls = await this.db.query(
      `SELECT t.id AS task_id, v.vin, t.device_serial, t.device_type_code
       FROM tasks t JOIN vehicles v ON v.id = t.vehicle_id
       WHERE t.project_id=$1 AND t.vendor_id=$2 AND t.type='uninstall' AND t.status='completed' AND t.deleted_at IS NULL`,
      [projectId, vendorId],
    );
    for (const row of uninstalls) {
      await this.db.execute(
        `INSERT INTO billing_line_items (id, billing_summary_id, tenant_id, task_id, line_type, description, vehicle_vin, device_serial, device_type_code, unit_cost_cents, quantity, line_total_cents, currency)
         VALUES ($1,$2,$3,$4,'uninstall',$5,$6,$7,$8,$9,1,$9,$10)`,
        [randomUUID(), summaryId, tenantId, row.task_id,
         `Uninstall ${row.device_type_code} from ${row.vin}`,
         row.vin, row.device_serial, row.device_type_code,
         pricing.uninstall_cost_cents, pricing.currency],
      );
    }

    // No-show lines
    const noShows = await this.db.query(
      `SELECT t.id AS task_id, v.vin, t.device_type_code, ns.reason, ns.cost_cents
       FROM tasks t
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN no_shows ns ON ns.task_id = t.id
       WHERE t.project_id=$1 AND t.vendor_id=$2 AND t.deleted_at IS NULL`,
      [projectId, vendorId],
    );
    for (const row of noShows) {
      await this.db.execute(
        `INSERT INTO billing_line_items (id, billing_summary_id, tenant_id, task_id, line_type, description, vehicle_vin, device_type_code, unit_cost_cents, quantity, line_total_cents, currency)
         VALUES ($1,$2,$3,$4,'no_show',$5,$6,$7,$8,1,$8,$9)`,
        [randomUUID(), summaryId, tenantId, row.task_id,
         `No-show: ${row.vin} – ${row.reason}`,
         row.vin, row.device_type_code,
         row.cost_cents, pricing.currency],
      );
    }
  }
}
