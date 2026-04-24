import {
  Controller, Get, Post, Patch, Body, Param, Query, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, IsUUID, MaxLength,
} from 'class-validator';
import { ScopeAmendmentsService } from './scope-amendments.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';

class CreateAmendmentBody {
  @ApiProperty() @IsUUID() project_id: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() work_order_id?: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) reason: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() delta_devices?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() delta_vehicles?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() delta_cost_cents?: number;
  @ApiPropertyOptional() @IsOptional() @IsObject() payload?: Record<string, unknown>;
}

class DecideAmendmentBody {
  @ApiProperty({ enum: ['approve','reject'] })
  @IsEnum(['approve','reject']) decision: 'approve' | 'reject';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

@ApiTags('scope-amendments')
@ApiBearerAuth('access-token')
@Controller({ path: 'scope-amendments', version: '1' })
export class ScopeAmendmentsController {
  constructor(private readonly svc: ScopeAmendmentsService) {}

  @Post()
  @RequirePermission('edit_project')
  @Audit({ action: 'submit_scope_amendment', module: 'scope_amendments',
           entityType: 'scope_amendment', getEntityId: (r) => r?.id })
  create(
    @Body() dto: CreateAmendmentBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.create(dto, scope, user.sub); }

  @Get()
  @RequirePermission('view_project')
  list(
    @ScopeDecorator() scope: RequestScope,
    @Query('project_id') projectId?: string,
    @Query('status') status?: string,
  ) { return this.svc.list(scope, { project_id: projectId, status }); }

  @Patch(':id/decide')
  @RequirePermission('edit_project')
  @Audit({ action: 'decide_scope_amendment', module: 'scope_amendments',
           entityType: 'scope_amendment', getEntityId: (_, req) => req?.params?.id })
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideAmendmentBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.decide(id, dto, scope, user.sub); }

  @Patch(':id/apply')
  @RequirePermission('edit_project')
  @Audit({ action: 'apply_scope_amendment', module: 'scope_amendments',
           entityType: 'scope_amendment', getEntityId: (_, req) => req?.params?.id })
  apply(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.apply(id, scope, user.sub); }
}
