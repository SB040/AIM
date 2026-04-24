import {
  Controller, Post, Get, Body, Headers, RawBodyRequest,
  Req, UnauthorizedException, Logger, Param,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Request } from 'express';
import { SalesforceService, SfOpportunityPayload } from './salesforce.service';
import { Public } from '../auth/decorators/public.decorator';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestScope } from '../auth/guards/tenant.guard';

@ApiTags('integrations')
@Controller({ path: 'integrations/salesforce', version: '1' })
export class SalesforceController {
  private readonly logger = new Logger(SalesforceController.name);

  constructor(private readonly svc: SalesforceService) {}

  /**
   * Inbound webhook — Salesforce Outbound Message on Opportunity Won.
   * Validated by HMAC-SHA256 signature.
   */
  @Public()
  @Post('webhook')
  @ApiOperation({ summary: 'Salesforce inbound Opportunity Won webhook' })
  async webhook(
    @Req() req: Request,
    @Body() body: SfOpportunityPayload,
    @Headers('x-salesforce-signature') signature: string,
  ) {
    const rawBody = JSON.stringify(body);
    if (!this.svc.validateWebhookSignature(rawBody, signature ?? '')) {
      throw new UnauthorizedException('Invalid Salesforce webhook signature');
    }

    // Resolve tenant — in production this comes from Org ID header or body
    const tenantId = '00000000-0000-0000-0000-000000000001';
    return this.svc.handleOpportunityWon(body, tenantId);
  }

  /**
   * Mock endpoint — create a project as if triggered by a Salesforce Opportunity Won.
   * Used in development/demo when Salesforce is not connected.
   */
  @Post('mock-opportunity')
  @RequirePermission('create_project')
  @ApiOperation({ summary: 'Mock Salesforce opportunity (dev/demo only)' })
  async mockOpportunity(
    @Body() body: SfOpportunityPayload,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.handleOpportunityWon(body, scope.tenantId);
  }

  @Post('sync/:projectId')
  @RequirePermission('edit_project')
  @ApiOperation({ summary: 'Manually push project status to Salesforce' })
  async syncProject(
    @Param('projectId') projectId: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    await this.svc.pushStatusToSalesforce(projectId, scope.tenantId);
    return { synced: true };
  }
}
