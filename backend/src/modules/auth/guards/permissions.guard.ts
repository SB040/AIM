import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ModuleRef } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/require-permission.decorator';
import { RequestUser } from '../interfaces/jwt-payload.interface';

/**
 * Permission gate.
 *
 * 1. Static role-derived permissions (in JWT) cover the common case.
 * 2. If those don't satisfy the requirement, we check `permission_grants`
 *    via PermissionGrantsService to honour OOO temporary access.
 *    The lookup is per-request and only fires when needed.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly moduleRef: ModuleRef,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as RequestUser;

    if (!user) throw new ForbiddenException('No authenticated user');

    let hasAll = required.every((perm) => user.permissions.includes(perm));

    if (!hasAll) {
      const missing = required.filter((p) => !user.permissions.includes(p));

      // Look up active OOO grants. Lazy resolve to avoid circular DI risk.
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { PermissionGrantsService } = require('../../permission-grants/permission-grants.service');
        const grants = this.moduleRef.get(PermissionGrantsService, { strict: false });
        if (grants) {
          // We pass scope_type/id from the request route params if available;
          // a full implementation could parse :id and dispatch by route prefix.
          const scopeId = request.params?.id;
          const scopeType =
            request.route?.path?.includes('projects') ? 'project' :
            request.route?.path?.includes('work-orders') ? 'work_order' :
            'tenant';
          const granted: string[] = await grants.resolveActivePermissions(
            user.sub, user.tenant_id, scopeType, scopeId,
          );
          hasAll = missing.every((p) => granted.includes(p));
        }
      } catch {
        // grants module may not be loaded — fall through to denial
      }
    }

    if (!hasAll) {
      throw new ForbiddenException(
        `Insufficient permissions. Required: ${required.join(', ')}`,
      );
    }

    return true;
  }
}
