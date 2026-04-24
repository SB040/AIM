import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request } from 'express';
import { DatabaseService } from '../../database/database.service';
import { randomUUID } from 'crypto';

export const AUDIT_KEY = 'audit';

export interface AuditMetadata {
  action: string;
  module: string;
  entityType: string;
  getEntityId?: (result: any, req?: any) => string | undefined;
}

export const Audit = (meta: AuditMetadata) => {
  const { SetMetadata } = require('@nestjs/common');
  return SetMetadata(AUDIT_KEY, meta);
};

/**
 * Captures audit log entries for every decorated mutation.
 * Applied at the controller method level via @Audit() decorator.
 * Runs after the response is sent — never blocks the request.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly db: DatabaseService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.get<AuditMetadata>(AUDIT_KEY, context.getHandler());
    if (!meta) return next.handle();

    const request = context.switchToHttp().getRequest<Request>();
    const user = (request as any).user;
    const scope = (request as any).scope;

    return next.handle().pipe(
      tap({
        next: (result) => {
          const entityId = meta.getEntityId?.(result, request);
          this.writeAuditLog({
            tenantId: scope?.tenantId,
            actorId: user?.sub,
            actorEmail: user?.email,
            action: meta.action,
            module: meta.module,
            entityType: meta.entityType,
            entityId: entityId ?? null,
            afterState: result,
            ipAddress: request.ip,
            userAgent: request.get('user-agent'),
            correlationId: request.headers['x-correlation-id'] as string,
          }).catch(() => {
            // Audit log failure must never fail the request
          });
        },
      }),
    );
  }

  private async writeAuditLog(params: {
    tenantId: string;
    actorId?: string;
    actorEmail?: string;
    action: string;
    module: string;
    entityType: string;
    entityId: string | null;
    beforeState?: unknown;
    afterState?: unknown;
    ipAddress?: string;
    userAgent?: string;
    correlationId?: string;
  }): Promise<void> {
    if (!params.tenantId) return;

    await this.db.execute(
      `INSERT INTO audit_logs
         (id, tenant_id, actor_id, actor_type, actor_email, action, module,
          entity_type, entity_id, before_state, after_state,
          ip_address, user_agent, correlation_id)
       VALUES ($1,$2,$3,'user',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        randomUUID(),
        params.tenantId,
        params.actorId ?? null,
        params.actorEmail ?? null,
        params.action,
        params.module,
        params.entityType,
        params.entityId ?? null,
        params.beforeState ? JSON.stringify(params.beforeState) : null,
        params.afterState ? JSON.stringify(params.afterState) : null,
        params.ipAddress ?? null,
        params.userAgent ?? null,
        params.correlationId ?? null,
      ],
    );
  }
}
