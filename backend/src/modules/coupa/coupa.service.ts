import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AppConfigService } from '../../config/config.service';
import axios from 'axios';
import { randomUUID } from 'crypto';

@Injectable()
export class CoupaService {
  private readonly logger = new Logger(CoupaService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly config: AppConfigService,
  ) {}

  /**
   * Push approved billing summary to Coupa.
   * Records every API call in coupa_sync_logs for audit trail.
   */
  async pushBillingSummary(billingSummaryId: string, tenantId: string): Promise<void> {
    const summary = await this.db.queryOne<any>(
      `SELECT bs.*, p.name AS project_name, v.name AS vendor_name,
              v.contact_email AS vendor_email
       FROM billing_summaries bs
       JOIN projects p ON p.id = bs.project_id
       JOIN vendors v  ON v.id = bs.vendor_id
       WHERE bs.id = $1 AND bs.tenant_id = $2`,
      [billingSummaryId, tenantId],
    );

    if (!summary) {
      this.logger.error(`Billing summary ${billingSummaryId} not found`);
      return;
    }

    const lineItems = await this.db.query(
      `SELECT * FROM billing_line_items WHERE billing_summary_id = $1`,
      [billingSummaryId],
    );

    const payload = this.buildCoupaPayload(summary, lineItems);
    const logId = randomUUID();

    await this.db.execute(
      `INSERT INTO coupa_sync_logs (id, tenant_id, billing_summary_id, direction, status, request_payload)
       VALUES ($1,$2,$3,'outbound','pending',$4)`,
      [logId, tenantId, billingSummaryId, JSON.stringify(payload)],
    );

    try {
      const { apiUrl, apiKey } = this.config.coupa;
      const response = await axios.post(
        `${apiUrl}/requisitions`,
        payload,
        {
          headers: {
            'X-COUPA-API-KEY': apiKey,
            'Accept': 'application/json',
            'Content-Type': 'application/json',
          },
          timeout: 15_000,
        },
      );

      const coupaRefId = response.data?.id ?? response.data?.requisition_number;

      await this.db.execute(
        `UPDATE coupa_sync_logs SET status='success', response_payload=$1, http_status_code=$2, synced_at=NOW()
         WHERE id=$3`,
        [JSON.stringify(response.data), response.status, logId],
      );

      await this.db.execute(
        `UPDATE billing_summaries SET status='pushed_to_coupa', coupa_reference_id=$1, pushed_to_coupa_at=NOW()
         WHERE id=$2`,
        [String(coupaRefId), billingSummaryId],
      );

      this.logger.log(`Billing summary ${billingSummaryId} pushed to Coupa (ref: ${coupaRefId})`);
    } catch (err: any) {
      const statusCode = err.response?.status;
      const errorBody  = JSON.stringify(err.response?.data ?? err.message);

      await this.db.execute(
        `UPDATE coupa_sync_logs SET status='failed', error_message=$1, http_status_code=$2, synced_at=NOW()
         WHERE id=$3`,
        [errorBody, statusCode ?? null, logId],
      );

      this.logger.error(`Coupa push failed for ${billingSummaryId}: ${errorBody}`);
      throw err;
    }
  }

  /**
   * Sync invoice and payment status back from Coupa.
   * Called by webhook or polling job.
   */
  async syncStatus(coupaReferenceId: string, statusPayload: Record<string, unknown>, tenantId: string): Promise<void> {
    const summary = await this.db.queryOne<{ id: string }>(
      `SELECT id FROM billing_summaries WHERE coupa_reference_id = $1 AND tenant_id = $2`,
      [coupaReferenceId, tenantId],
    );
    if (!summary) {
      this.logger.warn(`No billing summary found for Coupa ref: ${coupaReferenceId}`);
      return;
    }

    const invoiceStatus  = statusPayload['invoice_status']  as string | undefined;
    const paymentStatus  = statusPayload['payment_status']  as string | undefined;
    const invoiceNumber  = statusPayload['invoice_number']  as string | undefined;
    const poNumber       = statusPayload['po_number']       as string | undefined;
    const paidAt         = statusPayload['paid_at']         as string | undefined;

    await this.db.execute(
      `UPDATE billing_summaries SET
         coupa_invoice_status  = COALESCE($1, coupa_invoice_status),
         coupa_payment_status  = COALESCE($2, coupa_payment_status),
         coupa_invoice_number  = COALESCE($3, coupa_invoice_number),
         coupa_po_number       = COALESCE($4, coupa_po_number),
         coupa_paid_at         = COALESCE($5::timestamptz, coupa_paid_at),
         status = CASE WHEN $2 = 'paid' THEN 'paid' ELSE status END,
         last_synced_at        = NOW()
       WHERE id = $6`,
      [invoiceStatus, paymentStatus, invoiceNumber, poNumber, paidAt ?? null, summary.id],
    );

    await this.db.execute(
      `INSERT INTO coupa_sync_logs (id, tenant_id, billing_summary_id, direction, status, response_payload)
       VALUES ($1,$2,$3,'inbound','success',$4)`,
      [randomUUID(), tenantId, summary.id, JSON.stringify(statusPayload)],
    );

    this.logger.log(`Coupa status synced for ${summary.id}: invoice=${invoiceStatus}, payment=${paymentStatus}`);
  }

  private buildCoupaPayload(summary: any, lineItems: any[]): Record<string, unknown> {
    return {
      description: `Installation services – ${summary.project_name} (${summary.vendor_name})`,
      requested_by: { login: 'system@motive.com' },
      ship_to_attention: summary.vendor_name,
      currency: { code: summary.currency },
      line_items: lineItems.map((li, idx) => ({
        line_num: idx + 1,
        description: li.description,
        quantity: li.quantity,
        unit_price: (li.unit_cost_cents / 100).toFixed(2),
        total: (li.line_total_cents / 100).toFixed(2),
        currency: { code: li.currency },
      })),
      custom_fields: {
        project_id: summary.project_id,
        vendor_id: summary.vendor_id,
        billing_summary_id: summary.id,
      },
    };
  }
}
