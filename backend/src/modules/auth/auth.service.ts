import {
  Injectable,
  Logger,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { OktaService, OktaTokenClaims } from './okta.service';
import { JwtService } from './jwt.service';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { randomUUID } from 'crypto';

export interface UserRow {
  id: string;
  tenant_id: string;
  okta_user_id: string;
  email: string;
  full_name: string;
  user_type: string;
  vendor_id: string | null;
  customer_id: string | null;
  is_active: boolean;
}

interface RolePermissionRow {
  role_name: string;
  permission_key: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly oktaService: OktaService,
    private readonly jwtService: JwtService,
  ) {}

  async handleOktaCallback(
    code: string,
    state?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ accessToken: string; refreshToken: string; user: UserRow }> {
    const claims = await this.oktaService.exchangeCode(code, state);
    const user = await this.upsertUser(claims);

    if (!user.is_active) {
      throw new UnauthorizedException('Your account has been deactivated. Contact your administrator.');
    }

    const { accessToken, refreshToken } = await this.issueTokens(
      user,
      ipAddress,
      userAgent,
    );

    // Update last login
    await this.db.execute(
      `UPDATE users SET last_login_at = NOW() WHERE id = $1`,
      [user.id],
    );

    this.logger.log(`User logged in: ${user.email} (${user.id})`);

    return { accessToken, refreshToken, user };
  }

  async refreshSession(
    refreshToken: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const tokenHash = this.jwtService.hashToken(refreshToken);

    // Validate stored refresh token
    const stored = await this.db.queryOne<{
      user_id: string;
      expires_at: Date;
      revoked_at: Date | null;
    }>(
      `SELECT user_id, expires_at, revoked_at
       FROM refresh_tokens
       WHERE token_hash = $1`,
      [tokenHash],
    );

    if (!stored) throw new UnauthorizedException('Invalid refresh token');
    if (stored.revoked_at) throw new UnauthorizedException('Refresh token has been revoked');
    if (new Date() > new Date(stored.expires_at)) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    // Rotate: revoke old token
    await this.db.execute(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1`,
      [tokenHash],
    );

    // Load user
    const user = await this.db.queryOne<UserRow>(
      `SELECT id, tenant_id, okta_user_id, email, full_name, user_type,
              vendor_id, customer_id, is_active
       FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [stored.user_id],
    );

    if (!user || !user.is_active) {
      throw new UnauthorizedException('User account is inactive');
    }

    return this.issueTokens(user, ipAddress, userAgent);
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.jwtService.hashToken(refreshToken);
    await this.db.execute(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash],
    );
  }

  async getMe(userId: string): Promise<UserRow & { roles: string[]; permissions: string[] }> {
    const user = await this.db.queryOne<UserRow>(
      `SELECT id, tenant_id, okta_user_id, email, full_name, user_type, vendor_id, customer_id, is_active
       FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [userId],
    );
    if (!user) throw new NotFoundException('User not found');

    const { roles, permissions } = await this.loadRolesAndPermissions(user.id, user.tenant_id);
    return { ...user, roles, permissions };
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private async upsertUser(claims: OktaTokenClaims): Promise<UserRow> {
    // Find tenant (single-tenant for now — multi-tenant resolved via Okta groups/metadata)
    const tenant = await this.db.queryOne<{ id: string }>(
      `SELECT id FROM tenants WHERE is_active = true ORDER BY created_at ASC LIMIT 1`,
    );
    if (!tenant) throw new UnauthorizedException('No active tenant found');

    const existing = await this.db.queryOne<UserRow>(
      `SELECT id, tenant_id, okta_user_id, email, full_name, user_type, vendor_id, customer_id, is_active
       FROM users WHERE okta_user_id = $1`,
      [claims.sub],
    );

    if (existing) {
      // Sync email and name on every login
      await this.db.execute(
        `UPDATE users SET email = $1, full_name = $2, updated_at = NOW()
         WHERE id = $3`,
        [claims.email, claims.name ?? existing.full_name, existing.id],
      );
      return { ...existing, email: claims.email, full_name: claims.name ?? existing.full_name };
    }

    // New user — create internal record
    const [user] = await this.db.query<UserRow>(
      `INSERT INTO users (id, tenant_id, okta_user_id, email, full_name, user_type)
       VALUES ($1, $2, $3, $4, $5, 'internal')
       RETURNING id, tenant_id, okta_user_id, email, full_name, user_type, vendor_id, customer_id, is_active`,
      [randomUUID(), tenant.id, claims.sub, claims.email, claims.name ?? claims.email],
    );
    this.logger.log(`New user provisioned: ${user.email}`);
    return user;
  }

  private async loadRolesAndPermissions(
    userId: string,
    tenantId: string,
  ): Promise<{ roles: string[]; permissions: string[] }> {
    const rows = await this.db.query<RolePermissionRow>(
      `SELECT DISTINCT r.name AS role_name, p.key AS permission_key
       FROM user_roles ur
       JOIN roles r           ON r.id = ur.role_id
       JOIN role_permissions rp ON rp.role_id = r.id
       JOIN permissions p     ON p.id = rp.permission_id
       WHERE ur.user_id = $1 AND ur.tenant_id = $2`,
      [userId, tenantId],
    );

    const roles = [...new Set(rows.map((r) => r.role_name))];
    const permissions = [...new Set(rows.map((r) => r.permission_key))];
    return { roles, permissions };
  }

  private async issueTokens(
    user: UserRow,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const { roles, permissions } = await this.loadRolesAndPermissions(
      user.id,
      user.tenant_id,
    );

    const platform =
      user.user_type === 'vendor'
        ? 'vendor'
        : user.user_type === 'customer'
        ? 'customer'
        : 'internal';

    const payload: JwtPayload = {
      sub: user.id,
      tenant_id: user.tenant_id,
      okta_user_id: user.okta_user_id,
      email: user.email,
      full_name: user.full_name,
      user_type: user.user_type as JwtPayload['user_type'],
      roles,
      permissions,
      platform,
      vendor_id: user.vendor_id ?? null,
      customer_id: user.customer_id ?? null,
    };

    const accessToken = await this.jwtService.signAccessToken(payload);
    const refreshToken = await this.jwtService.signRefreshToken(user.id);
    const tokenHash = this.jwtService.hashToken(refreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.db.execute(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.id, tokenHash, expiresAt, ipAddress ?? null, userAgent ?? null],
    );

    return { accessToken, refreshToken };
  }
}
