import { Controller, Get, Post, Patch, Body, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { VendorsService } from './vendors.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';

@ApiTags('vendors')
@ApiBearerAuth('access-token')
@Controller({ path: 'vendors', version: '1' })
export class VendorsController {
  constructor(private readonly svc: VendorsService) {}

  @Post()
  @RequirePermission('manage_vendors')
  create(@Body() dto: any, @ScopeDecorator() scope: RequestScope, @CurrentUser() user: RequestUser) {
    return this.svc.create(dto, scope);
  }

  @Get()
  @RequirePermission('view_vendors')
  findAll(@ScopeDecorator() scope: RequestScope) {
    return this.svc.findAll(scope);
  }

  @Get(':id')
  @RequirePermission('view_vendors')
  findOne(@Param('id', ParseUUIDPipe) id: string, @ScopeDecorator() scope: RequestScope) {
    return this.svc.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission('manage_vendors')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: any, @ScopeDecorator() scope: RequestScope) {
    return this.svc.update(id, dto, scope);
  }

  @Patch(':id/pricing')
  @RequirePermission('manage_vendor_pricing')
  @ApiOperation({ summary: 'Update vendor pricing (versioned)' })
  updatePricing(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: any,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.updatePricing(id, dto, scope, user.sub);
  }
}
