import {
  Injectable, BadRequestException, NotFoundException, ForbiddenException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { EventsService } from '../events/events.service';
import { randomUUID } from 'crypto';

export interface CreateGrantDto {
  grantee_user_id: string;
  scope_type: 'project' | 'work_order' | 'tenant';
  scope_id?: string;
  permission_keys: string[];
  reason: string;
  expires_at: string;            // ISO timestamp
}

const MAX_DURATION_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

@Injectable()
export class PermissionGrantsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly notifications: NotificationsService,
    private readonly events: EventsService,
  ) {}

  async create(dto: CreateGrantDto, scope: RequestScope, admin: JwtPayload) {
    if (admin.user_type !== 'internal' || !admin.roles.includes('admin')) {
      throw new ForbiddenException('Only admins can create permission grants');
    }
    if (!dto.reason?.trim()) throw new BadRequestException('Reason is required');
    if (!dto.permission_keys?.length) throw new BadRequestException('At least one permission_key required');

    const expiresAt = new Date(dto.expires_at);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date())
      throw new BadRequestException('expires_at must be a future timestamp');
    if (expiresAt.getTime() - Date.now() > MAX_DURATION_MS)
      throw new BadRequestException('Grant duration cannot exceed 14 days');

    if (dto.scope_type !== 'tenant' && !dto.scope_id)
      throw new BadRequestException('scope_id required for project/work_order scope');

    const grantee = await this.db.queryOne<{ id: string; email: string }>(
      `SELECT id, email FROM users
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL AND is_active = true`,
      [dto.grantee_user_id, scope.tenantId],
    );
    if (!grantee) throw new NotFoundException('Grantee not found');

    const id = randomUUID();
    await this.db.execute(
      `INSERT INTO permission_grants
         (id, tenant_id, grantee_user_id, granted_by,
          scope_type, scope_id, permission_keys, reason, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        id, scope.tenantId, dto.grantee_user_id, admin.sub,
        dto.scope_type, dto.scope_id ?? null, dto.permission_keys,
        dto.reason, expiresAt,
      ],
    );

    await this.notifications.send({
      tenantId: scope.tenantId,
      channel: 'in_app',
      recipientUserId: dto.grantee_user_id,
      subject: `Temporary access granted (${dto.permission_keys.join(', ')})`,
      body: `${admin.full_name} granted you temporary access for: ${dto.reason}. ` +
            `Expires at ${expiresAt.toISOString()}.`,
      templateKey: 'permission.grant.created',
      relatedEntityType: 'permission_grant', relatedEntityId: id,
      metadata: { scope_type: dto.scope_type, scope_id: dto.scope_id ?? null },
    });

    await this.events.emit({
      type: 'aim.permission.grant.created.v1',
      aggregateType: 'permission_grant', aggregateId: id,
      tenantId: scope.tenantId, producedBy: admin.sub,
      payload: {
        grantee_user_id: dto.grantee_user_id,
        scope_type: dto.scope_type, scope_id: dto.scope_id ?? null,
        permission_keys: dto.permission_keys, expires_at: expiresAt,
      },
    });

    return { id, expires_at: expiresAt };
  }

  async revoke(id: string, scope: RequestScope, actor: JwtPayload, reason: string) {
    const grant = await this.db.queryOne<{ id: string; status: string; grantee_user_id: string }>(
      `SELECT id, status, grantee_user_id FROM permission_grants
        WHERE id = $1 AND tenant_id = $2`,
      [id, scope.tenantId],
    );
    if (!grant) throw new NotFoundException('Grant not found');
    if (grant.status !== 'active') throw new BadRequestException(`Grant is ${grant.status}`);

    await this.db.execute(
      `UPDATE permission_grants
          SET status = 'revoked', revoked_at = NOW(), revoked_by = $1, revocation_reason = $2
        WHERE id = $3 AND tenant_id = $4`,
      [actor.sub, reason || 'manual_revocation', id, scope.tenantId],
    );
    await this.notifications.send({
      tenantId: scope.tenantId, channel: 'in_app',
      recipientUserId: grant.grantee_user_id,
      subject: 'Temporary access revoked',
      body: `Your temporary access (grant ${id}) has been revoked. Reason: ${reason || '—'}`,
      templateKey: 'permission.grant.revoked',
      relatedEntityType: 'permission_grant', relatedEntityId: id,
    });
    return { revoked: true };
  }

  async list(scope: RequestScope, granteeUserId?: string) {
    const conditions = ['tenant_id = $1'];
    const params: unknown[] = [scope.tenantId];
    let idx = 2;
    if (granteeUserId) { conditions.push(`grantee_user_id = $${idx++}`); params.push(granteeUserId); }
    return this.db.query(
      `SELECT id, grantee_user_id, granted_by, scope_type, scope_id,
              permission_keys, reason, status, granted_at, expires_at,
              revoked_at, revoked_by, revocation_reason
         FROM permission_grants
        WHERE ${conditions.join(' AND ')}
     ORDER BY granted_at DESC LIMIT 200`,
      params,
    );
  }

  /**
   * Returns active permission keys granted to this user that apply within
   * `(scope_type, scope_id)`. Used by guards / permission resolution.
   */
  async resolveActivePermissions(
    userId: string, tenantId: string,
    scopeType?: string, scopeId?: string,
  ): Promise<string[]> {
    const conditions = ['tenant_id = $1','grantee_user_id = $2',
                        "status = 'active'", 'expires_at > NOW()'];
    const params: unknown[] = [tenantId, userId];
    let idx = 3;
    if (scopeType) {
      conditions.push(`(scope_type = $${idx++} OR scope_type = 'tenant')`);
      params.push(scopeType);
    }
    if (scopeId) {
      conditions.push(`(scope_id = $${idx++} OR scope_id IS NULL)`);
      params.push(scopeId);
    }
    const rows = await this.db.query<{ permission_keys: string[] }>(
      `SELECT permission_keys FROM permission_grants WHERE ${conditions.join(' AND ')}`,
      params,
    );
    const out = new Set<string>();
    for (const r of rows) for (const k of r.permission_keys) out.add(k);
    return Array.from(out);
  }

  /** Auto-revoke job. Marks expired grants and emits events. */
  async expireOverdue(): Promise<number> {
    const rows = await this.db.query<{ id: string; tenant_id: string; grantee_user_id: string }>(
      `UPDATE permission_grants
          SET status = 'expired'
        WHERE status = 'active' AND expires_at <= NOW()
       RETURNING id, tenant_id, grantee_user_id`,
    );
    for (const r of rows) {
      await this.events.emit({
        type: 'aim.permission.grant.expired.v1',
        aggregateType: 'permission_grant', aggregateId: r.id,
        tenantId: r.tenant_id,
        payload: { grantee_user_id: r.grantee_user_id },
      });
      await this.notifications.send({
        tenantId: r.tenant_id, channel: 'in_app',
        recipientUserId: r.grantee_user_id,
        subject: 'Temporary access expired',
        body: 'Your temporary access has reached its expiry and is now revoked.',
        templateKey: 'permission.grant.expired',
        relatedEntityType: 'permission_grant', relatedEntityId: r.id,
      });
    }
    return rows.length;
  }
}
