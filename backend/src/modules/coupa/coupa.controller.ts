import { Controller, Post, Body, Headers, UnauthorizedException, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { CoupaService } from './coupa.service';
import { Public } from '../auth/decorators/public.decorator';
import { RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestScope } from '../auth/guards/tenant.guard';
import { AppConfigService } from '../../config/config.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';

@ApiTags('billing')
@Controller({ path: 'integrations/coupa', version: '1' })
export class CoupaController {
  private readonly logger = new Logger(CoupaController.name);

  constructor(
    private readonly coupaService: CoupaService,
    private readonly config: AppConfigService,
  ) {}

  @Post('push/:summaryId')
  @RequirePermission('approve_billing')
  @ApiOperation({ summary: 'Push approved billing summary to Coupa' })
  async push(
    @Body('summary_id') summaryId: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    await this.coupaService.pushBillingSummary(summaryId, scope.tenantId);
    return { pushed: true, summary_id: summaryId };
  }

  /**
   * Coupa webhook endpoint — receives status updates (invoice created, PO approved, paid).
   * Validates a shared secret header. No JWT auth (Coupa calls this, not our frontend).
   */
  @Public()
  @Post('webhook')
  @ApiOperation({ summary: 'Coupa inbound webhook (status sync)' })
  async webhook(
    @Body() body: Record<string, unknown>,
    @Headers('x-coupa-api-key') apiKey: string,
  ) {
    if (apiKey !== this.config.coupa.apiKey) {
      throw new UnauthorizedException('Invalid Coupa webhook key');
    }

    const coupaRefId = body['requisition_id'] ?? body['reference_id'];
    if (!coupaRefId) {
      this.logger.warn('Coupa webhook missing reference_id');
      return { received: true };
    }

    // In production: resolve tenantId from Coupa reference
    // For now, use the first active tenant
    const tenantId = '00000000-0000-0000-0000-000000000001';
    await this.coupaService.syncStatus(String(coupaRefId), body, tenantId);
    return { received: true };
  }
}
