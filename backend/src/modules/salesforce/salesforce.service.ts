import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AppConfigService } from '../../config/config.service';
import { createHmac } from 'crypto';
import { randomUUID } from 'crypto';
import axios from 'axios';

export interface SfOpportunityPayload {
  opportunity_id: string;
  opportunity_name: string;
  account_name: string;
  account_id: string;
  close_date: string;
  amount: number;
  stage: string;
  device_line_items: Array<{
    device_serial: string;
    device_type_code: string;
    sf_order_line_id?: string;
  }>;
}

@Injectable()
export class SalesforceService {
  private readonly logger = new Logger(SalesforceService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly config: AppConfigService,
  ) {}

  /**
   * Validate the HMAC-SHA256 signature on inbound Salesforce webhooks.
   */
  validateWebhookSignature(payload: string, signature: string): boolean {
    const expected = createHmac('sha256', this.config.salesforce.webhookSecret)
      .update(payload)
      .digest('hex');
    return `sha256=${expected}` === signature;
  }

  /**
   * Handle inbound "Opportunity Won" event from Salesforce.
   * Creates an Installation Project and allocates the device pool.
   */
  async handleOpportunityWon(payload: SfOpportunityPayload, tenantId: string): Promise<{ project_id: string }> {
    // Check for duplicate
    const existingProject = await this.db.queryOne<{ id: string }>(
      `SELECT id FROM projects WHERE sf_opportunity_id = $1`, [payload.opportunity_id],
    );
    if (existingProject) {
      this.logger.warn(`Duplicate SF opportunity ${payload.opportunity_id} — skipping`);
      this.logSync(tenantId, null, payload.opportunity_id, 'inbound', 'opportunity_won', payload, 'success');
      return { project_id: existingProject.id };
    }

    // Upsert customer (SF Account → internal Customer)
    let customer = await this.db.queryOne<{ id: string }>(
      `SELECT id FROM customers WHERE code = $1 AND tenant_id = $2`,
      [payload.account_id, tenantId],
    );
    if (!customer) {
      const [c] = await this.db.query<{ id: string }>(
        `INSERT INTO customers (id, tenant_id, name, code) VALUES ($1,$2,$3,$4) RETURNING id`,
        [randomUUID(), tenantId, payload.account_name, payload.account_id],
      );
      customer = c;
    }

    // Create project
    const projectId = randomUUID();
    await this.db.execute(
      `INSERT INTO projects
         (id, tenant_id, customer_id, name, sf_opportunity_id, sf_opportunity_name, status)
       VALUES ($1,$2,$3,$4,$5,$6,'draft')`,
      [projectId, tenantId, customer.id, payload.opportunity_name,
       payload.opportunity_id, payload.opportunity_name],
    );

    // Allocate device pool from SF order line items
    for (const item of payload.device_line_items ?? []) {
      await this.db.execute(
        `INSERT INTO project_device_pool
           (id, project_id, tenant_id, device_serial, device_type_code, sf_order_line_id)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (device_serial) DO NOTHING`,
        [randomUUID(), projectId, tenantId, item.device_serial,
         item.device_type_code, item.sf_order_line_id ?? null],
      );
    }

    this.logger.log(`SF Opportunity ${payload.opportunity_id} → Project ${projectId} (${payload.device_line_items?.length ?? 0} devices)`);
    await this.logSync(tenantId, projectId, payload.opportunity_id, 'inbound', 'opportunity_won', payload, 'success');

    return { project_id: projectId };
  }

  /**
   * Push status update back to Salesforce.
   * Fire-and-forget with error logging. SF is NOT our system of record.
   */
  async pushStatusToSalesforce(projectId: string, tenantId: string): Promise<void> {
    const project = await this.db.queryOne<any>(
      `SELECT id, sf_opportunity_id, status, completion_pct, completed_at
       FROM projects WHERE id = $1 AND tenant_id = $2`,
      [projectId, tenantId],
    );
    if (!project?.sf_opportunity_id) return;

    const payload = {
      installation_status: project.status,
      completion_percentage: project.completion_pct,
      completed_at: project.completed_at,
    };

    try {
      const sfToken = await this.getSfAccessToken();
      await axios.patch(
        `${this.config.salesforce.loginUrl}/services/data/v59.0/sobjects/Opportunity/${project.sf_opportunity_id}`,
        { Installation_Status__c: project.status, Completion_Pct__c: project.completion_pct },
        { headers: { Authorization: `Bearer ${sfToken}`, 'Content-Type': 'application/json' } },
      );
      await this.logSync(tenantId, projectId, project.sf_opportunity_id, 'outbound', 'status_update', payload, 'success');
    } catch (err: any) {
      this.logger.error(`SF outbound sync failed for ${projectId}: ${err.message}`);
      await this.logSync(tenantId, projectId, project.sf_opportunity_id, 'outbound', 'status_update', payload, 'failed', err.message);
    }
  }

  private async getSfAccessToken(): Promise<string> {
    const { clientId, clientSecret, loginUrl } = this.config.salesforce;
    const response = await axios.post(
      `${loginUrl}/services/oauth2/token`,
      new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }),
    );
    return response.data.access_token;
  }

  private async logSync(
    tenantId: string, projectId: string | null, sfOpportunityId: string,
    direction: string, eventType: string, payload: unknown,
    status: string, errorMessage?: string,
  ) {
    await this.db.execute(
      `INSERT INTO salesforce_sync_records
         (id, tenant_id, project_id, sf_opportunity_id, direction, event_type, payload, status, error_message)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [randomUUID(), tenantId, projectId, sfOpportunityId, direction, eventType,
       JSON.stringify(payload), status, errorMessage ?? null],
    ).catch(() => {});
  }
}
