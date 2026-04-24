import { Controller, Get, Post, Body, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { TechniciansService } from './technicians.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestScope } from '../auth/guards/tenant.guard';

@ApiTags('technicians')
@ApiBearerAuth('access-token')
@Controller({ path: 'technicians', version: '1' })
export class TechniciansController {
  constructor(private readonly svc: TechniciansService) {}

  @Post() @RequirePermission('manage_technicians')
  create(@Body() dto: any, @ScopeDecorator() scope: RequestScope) { return this.svc.create(dto, scope); }

  @Get() @RequirePermission('view_technicians')
  findAll(@ScopeDecorator() scope: RequestScope) { return this.svc.findAll(scope); }

  @Get(':id') @RequirePermission('view_technicians')
  findOne(@Param('id', ParseUUIDPipe) id: string, @ScopeDecorator() scope: RequestScope) {
    return this.svc.findOne(id, scope);
  }

  @Get(':id/schedule') @RequirePermission('view_technicians')
  schedule(@Param('id', ParseUUIDPipe) id: string, @ScopeDecorator() scope: RequestScope) {
    return this.svc.getSchedule(id, scope);
  }
}
