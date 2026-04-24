import { Controller, Get, Post, Patch, Body, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { BillingService } from './billing.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';

@ApiTags('billing')
@ApiBearerAuth('access-token')
@Controller({ path: 'billing', version: '1' })
export class BillingController {
  constructor(private readonly svc: BillingService) {}

  @Post('generate')
  @RequirePermission('generate_billing')
  @ApiOperation({ summary: 'Generate billing summary (server-calculated, deterministic)' })
  generate(
    @Body() dto: { project_id: string; vendor_id: string },
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.generateSummary(dto.project_id, dto.vendor_id, scope, user.sub);
  }

  @Get()
  @RequirePermission('view_billing')
  findAll(@Query() query: any, @ScopeDecorator() scope: RequestScope) {
    return this.svc.findAll(scope, query);
  }

  @Get(':id')
  @RequirePermission('view_billing')
  findOne(@Param('id', ParseUUIDPipe) id: string, @ScopeDecorator() scope: RequestScope) {
    return this.svc.findOne(id, scope);
  }

  @Post(':id/submit')
  @RequirePermission('submit_billing')
  @ApiOperation({ summary: 'Vendor submits billing summary' })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.submit(id, scope, user.sub);
  }

  @Post(':id/approve')
  @RequirePermission('approve_billing')
  @ApiOperation({ summary: 'Finance/PM approves billing for Coupa push' })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.approve(id, scope, user.sub);
  }
}
