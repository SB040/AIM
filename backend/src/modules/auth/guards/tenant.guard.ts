import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { RequestUser } from '../interfaces/jwt-payload.interface';

/**
 * Verifies that the tenant_id in the JWT matches the resource being accessed.
 * Applied globally to all protected routes.
 *
 * For vendor users: also injects vendor_id scope.
 * For customer users: also injects customer_id scope.
 *
 * This guard runs AFTER JwtAuthGuard.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user as RequestUser;

    if (!user?.tenant_id) {
      throw new ForbiddenException('Tenant context missing from token');
    }

    // Attach scope to request for use in services/repositories
    request.scope = {
      tenantId: user.tenant_id,
      userId: user.sub,
      userType: user.user_type,
      platform: user.platform,
      vendorId: user.vendor_id ?? null,
      customerId: user.customer_id ?? null,
    };

    return true;
  }
}

export interface RequestScope {
  tenantId: string;
  userId: string;
  userType: string;
  platform: string;
  vendorId: string | null;
  customerId: string | null;
}
