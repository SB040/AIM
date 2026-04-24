import {
  Injectable, NotFoundException, BadRequestException, ConflictException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { EventsService } from '../events/events.service';
import { NotificationsService } from '../notifications/notifications.service';
import { randomUUID } from 'crypto';

export type DocumentKind =
  | 'no_show_policy' | 'baa' | 'sow' | 'sow_amendment' | 'msa' | 'custom';

export interface CreateDocumentDto {
  kind: DocumentKind;
  title: string;
  body_md?: string;
  storage_url?: string;
  customer_id?: string;
  project_id?: string;
  requires_signature?: boolean;
}

export interface SignDocumentDto {
  signature_text: string; // typed name
  signer_title?: string;
}

@Injectable()
export class DocumentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateDocumentDto, scope: RequestScope, createdBy: string) {
    if (!dto.title?.trim()) throw new BadRequestException('title required');
    const id = randomUUID();
    const [row] = await this.db.query(
      `INSERT INTO documents
         (id, tenant_id, customer_id, project_id, kind, title, body_md,
          storage_url, requires_signature, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        id, scope.tenantId, dto.customer_id ?? null, dto.project_id ?? null,
        dto.kind, dto.title, dto.body_md ?? null, dto.storage_url ?? null,
        dto.requires_signature ?? true, createdBy,
      ],
    );

    if (dto.requires_signature !== false) {
      // Auto-create pending signature requests for affected customer admins.
      if (dto.customer_id) {
        const admins = await this.db.query<{ id: string; full_name: string; email: string }>(
          `SELECT id, full_name, email FROM users
            WHERE tenant_id = $1 AND customer_id = $2
              AND user_type = 'customer' AND is_active = true`,
          [scope.tenantId, dto.customer_id],
        );
        for (const admin of admins) {
          await this.db.execute(
            `INSERT INTO document_signatures
               (id, tenant_id, document_id, signer_user_id, signer_name, signer_email)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [randomUUID(), scope.tenantId, id, admin.id, admin.full_name, admin.email],
          );
          await this.notifications.send({
            tenantId: scope.tenantId, channel: 'in_app',
            recipientUserId: admin.id,
            subject: `Action required: sign "${row.title}"`,
            body: `A new document is awaiting your signature.`,
            templateKey: `document.${row.kind}.signature_required`,
            relatedEntityType: 'document', relatedEntityId: id,
          });
        }
      }
    }

    await this.events.emit({
      type: 'aim.document.created.v1',
      aggregateType: 'document', aggregateId: id,
      tenantId: scope.tenantId, producedBy: createdBy,
      payload: { kind: dto.kind, title: dto.title },
    });
    return row;
  }

  async listForCustomer(scope: RequestScope) {
    const customerId = scope.customerId;
    if (!customerId) throw new BadRequestException('Customer scope required');
    return this.db.query(
      `SELECT d.*,
              (SELECT s.status FROM document_signatures s
                WHERE s.document_id = d.id
                ORDER BY s.created_at DESC LIMIT 1) AS my_signature_status
         FROM documents d
        WHERE d.tenant_id = $1 AND d.status = 'active'
          AND (d.customer_id = $2 OR d.customer_id IS NULL)
     ORDER BY d.created_at DESC`,
      [scope.tenantId, customerId],
    );
  }

  async listForProject(projectId: string, scope: RequestScope) {
    return this.db.query(
      `SELECT * FROM documents
        WHERE tenant_id = $1 AND project_id = $2 AND status = 'active'
     ORDER BY created_at DESC`,
      [scope.tenantId, projectId],
    );
  }

  async getOne(id: string, scope: RequestScope) {
    const row = await this.db.queryOne(
      `SELECT d.*,
              (SELECT json_agg(json_build_object(
                'id', s.id, 'status', s.status,
                'signer_name', s.signer_name, 'signed_at', s.signed_at
              )) FROM document_signatures s
               WHERE s.document_id = d.id) AS signatures
         FROM documents d
        WHERE d.id = $1 AND d.tenant_id = $2`,
      [id, scope.tenantId],
    );
    if (!row) throw new NotFoundException('Document not found');
    return row;
  }

  async sign(documentId: string, dto: SignDocumentDto, scope: RequestScope, user: JwtPayload, ip?: string, ua?: string) {
    if (!dto.signature_text?.trim()) throw new BadRequestException('signature_text required');

    const sig = await this.db.queryOne<{ id: string; status: string }>(
      `SELECT id, status FROM document_signatures
        WHERE tenant_id = $1 AND document_id = $2 AND signer_user_id = $3
     ORDER BY created_at DESC LIMIT 1`,
      [scope.tenantId, documentId, user.sub],
    );
    if (!sig) throw new NotFoundException('No signature request found for this user/document');
    if (sig.status === 'signed') throw new ConflictException('Already signed');
    if (sig.status === 'declined') throw new BadRequestException('Previously declined');
    if (sig.status === 'expired') throw new BadRequestException('Signature request expired');

    await this.db.execute(
      `UPDATE document_signatures
          SET status = 'signed',
              signature_text = $1, signer_title = COALESCE($2, signer_title),
              ip_address = $3, user_agent = $4, signed_at = NOW()
        WHERE id = $5`,
      [dto.signature_text, dto.signer_title ?? null, ip ?? null, ua ?? null, sig.id],
    );

    await this.events.emit({
      type: 'aim.document.signed.v1',
      aggregateType: 'document', aggregateId: documentId,
      tenantId: scope.tenantId, producedBy: user.sub,
      payload: { signature_id: sig.id, signer_name: user.full_name },
    });
    return { signed: true, signature_id: sig.id };
  }

  async decline(documentId: string, reason: string, scope: RequestScope, user: JwtPayload) {
    const sig = await this.db.queryOne<{ id: string; status: string }>(
      `SELECT id, status FROM document_signatures
        WHERE tenant_id = $1 AND document_id = $2 AND signer_user_id = $3
     ORDER BY created_at DESC LIMIT 1`,
      [scope.tenantId, documentId, user.sub],
    );
    if (!sig) throw new NotFoundException('No signature request found');
    if (sig.status !== 'pending') throw new BadRequestException(`Signature is ${sig.status}`);
    await this.db.execute(
      `UPDATE document_signatures
          SET status = 'declined', declined_at = NOW(), decline_reason = $1
        WHERE id = $2`,
      [reason, sig.id],
    );
    await this.events.emit({
      type: 'aim.document.declined.v1',
      aggregateType: 'document', aggregateId: documentId,
      tenantId: scope.tenantId, producedBy: user.sub,
      payload: { signature_id: sig.id, reason },
    });
    return { declined: true };
  }
}
