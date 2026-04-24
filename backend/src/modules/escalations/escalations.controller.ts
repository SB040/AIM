import {
  Controller, Get, Post, Patch, Body, Param, Query, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { EscalationsService } from './escalations.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';

class CreateEscalationBody {
  @ApiProperty() @IsString() @IsNotEmpty() reason_code: string;
  @ApiPropertyOptional({ enum: ['low','medium','high','critical'] })
  @IsOptional() @IsEnum(['low','medium','high','critical'])
  severity?: 'low' | 'medium' | 'high' | 'critical';
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) summary: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() project_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() work_order_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() task_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() no_show_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() raised_to_user_id?: string;
}

class ResolveEscalationBody {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) resolution_notes: string;
  @ApiPropertyOptional({ enum: ['resolved','dismissed'] })
  @IsOptional() @IsEnum(['resolved','dismissed'])
  status?: 'resolved' | 'dismissed';
}

@ApiTags('escalations')
@ApiBearerAuth('access-token')
@Controller({ path: 'escalations', version: '1' })
export class EscalationsController {
  constructor(private readonly svc: EscalationsService) {}

  @Post()
  @RequirePermission('view_project')
  @Audit({ action: 'raise_escalation', module: 'escalations',
           entityType: 'escalation', getEntityId: (r) => r?.id })
  create(
    @Body() dto: CreateEscalationBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.create(dto, scope, user.sub); }

  @Get()
  @RequirePermission('view_project')
  @ApiOperation({ summary: 'List escalations (filterable by status, project)' })
  list(
    @ScopeDecorator() scope: RequestScope,
    @Query('status') status?: string,
    @Query('project_id') projectId?: string,
  ) { return this.svc.list(scope, { status, project_id: projectId }); }

  @Patch(':id/resolve')
  @RequirePermission('view_project')
  @Audit({ action: 'resolve_escalation', module: 'escalations',
           entityType: 'escalation', getEntityId: (_, req) => req?.params?.id })
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveEscalationBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.resolve(id, dto, scope, user.sub); }
}
