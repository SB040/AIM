import {
  Injectable, BadRequestException, ForbiddenException, NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { JwtService } from '../auth/jwt.service';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { randomUUID } from 'crypto';

export interface StartImpersonationDto {
  target_user_id: string;
  reason: string;
  duration_minutes?: number;
}

const DEFAULT_DURATION_MIN = 60;
const MAX_DURATION_MIN = 240;

/**
 * Admin View As. Issues a short-lived JWT representing the target user,
 * with extra claims `impersonated_by_admin_id` and `impersonation_session_id`.
 *
 * The audit interceptor + actor resolver should treat impersonation actions as
 * `actor_type=admin_viewas` (set in `actorTypeForRequest` below) so the trail
 * shows both admin and target identities.
 */
@Injectable()
export class ImpersonationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
  ) {}

  async start(
    dto: StartImpersonationDto, scope: RequestScope, admin: JwtPayload,
    ipAddress?: string, userAgent?: string,
  ) {
    if (admin.user_type !== 'internal' || !admin.roles.includes('admin')) {
      throw new ForbiddenException('Only admins can use View As');
    }
    if (!dto.reason?.trim()) {
      throw new BadRequestException('A reason is required to start View As.');
    }
    if (dto.target_user_id === admin.sub) {
      throw new BadRequestException('Cannot impersonate yourself.');
    }

    const target = await this.db.queryOne<{
      id: string; tenant_id: string; email: string; full_name: string;
      user_type: 'internal'|'vendor'|'customer';
      vendor_id: string|null; customer_id: string|null; is_active: boolean;
    }>(
      `SELECT id, tenant_id, email, full_name, user_type, vendor_id, customer_id, is_active
         FROM users WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [dto.target_user_id, scope.tenantId],
    );
    if (!target || !target.is_active) throw new NotFoundException('Target user not found / inactive');

    const minutes = Math.min(MAX_DURATION_MIN, Math.max(5, dto.duration_minutes ?? DEFAULT_DURATION_MIN));
    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + minutes * 60_000);

    await this.db.execute(
      `INSERT INTO impersonation_sessions
         (id, tenant_id, admin_user_id, impersonated_user_id, reason,
          expires_at, ip_address, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [sessionId, scope.tenantId, admin.sub, target.id, dto.reason,
       expiresAt, ipAddress ?? null, userAgent ?? null],
    );

    // Load the target's roles / perms so the impersonation token reflects
    // exactly what the target sees (subject to active permission grants).
    const rps = await this.db.query<{ role_name: string; permission_key: string }>(
      `SELECT DISTINCT r.name AS role_name, p.key AS permission_key
         FROM user_roles ur
         JOIN roles r           ON r.id = ur.role_id
         JOIN role_permissions rp ON rp.role_id = r.id
         JOIN permissions p     ON p.id = rp.permission_id
        WHERE ur.user_id = $1 AND ur.tenant_id = $2`,
      [target.id, target.tenant_id],
    );

    const roles = [...new Set(rps.map(r => r.role_name))];
    const permissions = [...new Set(rps.map(r => r.permission_key))];

    const payload = {
      sub: target.id,
      tenant_id: target.tenant_id,
      okta_user_id: '',
      email: target.email,
      full_name: target.full_name,
      user_type: target.user_type,
      roles, permissions,
      platform: target.user_type as 'internal'|'vendor'|'customer',
      vendor_id: target.vendor_id, customer_id: target.customer_id,
      // View As marker claims — guards & audit see these
      impersonated_by_admin_id: admin.sub,
      impersonated_by_email: admin.email,
      impersonation_session_id: sessionId,
    } as unknown as JwtPayload;

    const accessToken = await this.jwt.signAccessToken(payload);
    return {
      access_token: accessToken,
      session: {
        id: sessionId,
        admin_user_id: admin.sub,
        impersonated_user_id: target.id,
        impersonated_user_name: target.full_name,
        expires_at: expiresAt,
      },
    };
  }

  async end(sessionId: string, scope: RequestScope, actorId: string, endReason = 'admin_exit') {
    const result = await this.db.execute(
      `UPDATE impersonation_sessions
          SET ended_at = NOW(), end_reason = $1
        WHERE id = $2 AND tenant_id = $3 AND ended_at IS NULL`,
      [endReason, sessionId, scope.tenantId],
    );
    if (result === 0) throw new NotFoundException('Session not found / already ended');
    void actorId;
    return { ended: true };
  }

  async listActive(scope: RequestScope) {
    return this.db.query(
      `SELECT s.id, s.admin_user_id, a.full_name AS admin_name,
              s.impersonated_user_id, t.full_name AS target_name,
              s.reason, s.started_at, s.expires_at, s.ip_address
         FROM impersonation_sessions s
         JOIN users a ON a.id = s.admin_user_id
         JOIN users t ON t.id = s.impersonated_user_id
        WHERE s.tenant_id = $1 AND s.ended_at IS NULL
          AND s.expires_at > NOW()
        ORDER BY s.started_at DESC`,
      [scope.tenantId],
    );
  }

  /** Batch terminator. Run periodically. */
  async expireStale(): Promise<number> {
    return this.db.execute(
      `UPDATE impersonation_sessions
          SET ended_at = NOW(), end_reason = 'expired'
        WHERE ended_at IS NULL AND expires_at <= NOW()`,
    );
  }
}
