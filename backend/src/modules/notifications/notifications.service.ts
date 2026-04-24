import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { randomUUID } from 'crypto';

export type NotificationChannel = 'email' | 'in_app' | 'slack' | 'webhook';

export interface NotificationRequest {
  tenantId: string;
  channel: NotificationChannel;
  recipientUserId?: string;
  recipientEmail?: string;
  subject: string;
  body: string;
  templateKey?: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Pluggable notification dispatcher.
 *
 * Today: writes to the `notifications` table and logs.
 * Tomorrow: SendGrid / Slack / webhook drivers register and the dispatcher
 *           routes by channel.
 *
 * Calling code should NEVER block on send — failures are recorded and
 * surfaced via a future retry job.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly db: DatabaseService) {}

  async send(req: NotificationRequest): Promise<string> {
    const id = randomUUID();
    let status: 'pending' | 'sent' | 'failed' = 'pending';
    let errorMessage: string | null = null;

    try {
      await this.dispatch(req);
      status = 'sent';
    } catch (err) {
      status = 'failed';
      errorMessage = (err as Error).message;
      this.logger.warn(`Notification dispatch failed [${req.channel}]: ${errorMessage}`);
    }

    await this.db.execute(
      `INSERT INTO notifications
         (id, tenant_id, channel, recipient_user, recipient_email,
          subject, body, template_key, related_entity_type, related_entity_id,
          status, error_message, metadata, sent_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,
         CASE WHEN $11 = 'sent' THEN NOW() ELSE NULL END)`,
      [
        id, req.tenantId, req.channel,
        req.recipientUserId ?? null, req.recipientEmail ?? null,
        req.subject, req.body, req.templateKey ?? null,
        req.relatedEntityType ?? null, req.relatedEntityId ?? null,
        status, errorMessage, JSON.stringify(req.metadata ?? {}),
      ],
    );

    return id;
  }

  /**
   * Send the same notification to many recipients at once.
   * Each is recorded separately so retries / read state are per-recipient.
   */
  async sendMany(reqs: NotificationRequest[]): Promise<string[]> {
    const ids: string[] = [];
    for (const req of reqs) {
      ids.push(await this.send(req));
    }
    return ids;
  }

  /** Mark an in-app notification as read. */
  async markRead(id: string, userId: string): Promise<void> {
    await this.db.execute(
      `UPDATE notifications
          SET metadata = jsonb_set(metadata, '{read_at}', to_jsonb(NOW()::text))
        WHERE id = $1 AND recipient_user = $2 AND channel = 'in_app'`,
      [id, userId],
    );
  }

  async listForUser(userId: string, tenantId: string, unreadOnly = false) {
    const conditions = [
      'tenant_id = $1', 'recipient_user = $2',
      "channel = 'in_app'", "status = 'sent'",
    ];
    if (unreadOnly) conditions.push("(metadata->>'read_at') IS NULL");

    return this.db.query(
      `SELECT id, subject, body, template_key,
              related_entity_type, related_entity_id,
              metadata, sent_at, created_at,
              (metadata->>'read_at') AS read_at
       FROM notifications
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC LIMIT 100`,
      [tenantId, userId],
    );
  }

  // ─── Channel drivers (stubs) ────────────────────────────────────────────────

  private async dispatch(req: NotificationRequest): Promise<void> {
    switch (req.channel) {
      case 'email':   return this.sendEmail(req);
      case 'in_app':  return; // in-app = just persist; UI reads from DB
      case 'slack':   return this.sendSlack(req);
      case 'webhook': return this.sendWebhook(req);
    }
  }

  private async sendEmail(req: NotificationRequest): Promise<void> {
    if (!req.recipientEmail) throw new Error('email channel requires recipient_email');
    // SendGrid stub — TODO: replace with @sendgrid/mail call when keys land.
    this.logger.log(
      `[EMAIL stub] to=${req.recipientEmail} subject="${req.subject}"`,
    );
  }

  private async sendSlack(_req: NotificationRequest): Promise<void> {
    // TODO: Slack webhook integration
  }

  private async sendWebhook(_req: NotificationRequest): Promise<void> {
    // TODO: outbound webhook delivery
  }
}
