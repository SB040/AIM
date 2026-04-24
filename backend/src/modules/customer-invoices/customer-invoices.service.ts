import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';

/**
 * Customer-facing read-only projection of approved billing summaries.
 * Backed by the `customer_invoice_view` SQL view.
 */
@Injectable()
export class CustomerInvoicesService {
  constructor(private readonly db: DatabaseService) {}

  async list(
    scope: RequestScope,
    filters: { project_id?: string; status?: string } = {},
    page = 1, limit = 25,
  ) {
    if (!scope.customerId) throw new ForbiddenException('Customer scope required');

    const conditions = ['tenant_id = $1', 'customer_id = $2'];
    const params: unknown[] = [scope.tenantId, scope.customerId];
    let idx = 3;
    if (filters.project_id) { conditions.push(`project_id = $${idx++}`); params.push(filters.project_id); }
    if (filters.status)     { conditions.push(`status = $${idx++}`);     params.push(filters.status); }

    const where = conditions.join(' AND ');
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const offset = (safePage - 1) * safeLimit;

    const [{ total }] = await this.db.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM customer_invoice_view WHERE ${where}`, params,
    );
    const rows = await this.db.query(
      `SELECT * FROM customer_invoice_view
        WHERE ${where}
     ORDER BY created_at DESC
        LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, safeLimit, offset],
    );
    return {
      items: rows,
      pagination: { page: safePage, limit: safeLimit,
        total: parseInt(total), pages: Math.ceil(parseInt(total)/safeLimit) },
    };
  }

  async findOne(billingSummaryId: string, scope: RequestScope) {
    if (!scope.customerId) throw new ForbiddenException('Customer scope required');
    const row = await this.db.queryOne(
      `SELECT * FROM customer_invoice_view
        WHERE billing_summary_id = $1 AND tenant_id = $2 AND customer_id = $3`,
      [billingSummaryId, scope.tenantId, scope.customerId],
    );
    if (!row) throw new NotFoundException('Invoice not found');

    const lines = await this.db.query(
      `SELECT line_type, description, vehicle_vin, device_serial,
              device_type_code, quantity, unit_cost_cents, line_total_cents, currency
         FROM billing_line_items
        WHERE billing_summary_id = $1 AND tenant_id = $2`,
      [billingSummaryId, scope.tenantId],
    );
    return { ...row, lines };
  }
}
