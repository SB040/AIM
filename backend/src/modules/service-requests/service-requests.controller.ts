import {
  Controller, Get, Post, Patch, Body, Param, Query, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ServiceRequestsService } from './service-requests.service';
import { CurrentUser, RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';

class CreateSrBody {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(500) subject: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(10_000) body: string;
  @ApiPropertyOptional({ enum: ['support','question','complaint','change_request','other'] })
  @IsOptional() @IsEnum(['support','question','complaint','change_request','other'])
  kind?: 'support'|'question'|'complaint'|'change_request'|'other';
  @ApiPropertyOptional({ enum: ['low','normal','high','urgent'] })
  @IsOptional() @IsEnum(['low','normal','high','urgent'])
  priority?: 'low'|'normal'|'high'|'urgent';
  @ApiPropertyOptional() @IsOptional() @IsUUID() project_id?: string;
}

class AddSrMessageBody {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(10_000) body: string;
}

class UpdateSrStatusBody {
  @ApiProperty({ enum: ['open','in_progress','waiting_customer','resolved','closed','cancelled'] })
  @IsEnum(['open','in_progress','waiting_customer','resolved','closed','cancelled'])
  status: 'open'|'in_progress'|'waiting_customer'|'resolved'|'closed'|'cancelled';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) resolution_notes?: string;
}

@ApiTags('service-requests')
@ApiBearerAuth('access-token')
@Controller({ path: 'service-requests', version: '1' })
export class ServiceRequestsController {
  constructor(private readonly svc: ServiceRequestsService) {}

  @Post()
  @Audit({ action: 'create_service_request', module: 'service_requests',
           entityType: 'service_request', getEntityId: (r) => r?.id })
  create(
    @Body() dto: CreateSrBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.create(dto, scope, user); }

  @Get()
  @ApiOperation({ summary: 'List service requests (customer-scoped if customer login)' })
  list(
    @ScopeDecorator() scope: RequestScope,
    @Query('status') status?: any,
    @Query('project_id') projectId?: string,
    @Query('assigned_to') assignedTo?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.svc.list(
      scope,
      { status, project_id: projectId, assigned_to: assignedTo },
      page ? parseInt(page) : 1, limit ? parseInt(limit) : 25,
    );
  }

  @Get(':id')
  one(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.findOne(id, scope); }

  @Get(':id/messages')
  messages(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.listMessages(id, scope); }

  @Post(':id/messages')
  @Audit({ action: 'reply_service_request', module: 'service_requests',
           entityType: 'service_request', getEntityId: (_, req) => req?.params?.id })
  addMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddSrMessageBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.addMessage(id, dto, scope, user); }

  @Patch(':id/status')
  @Audit({ action: 'update_service_request_status', module: 'service_requests',
           entityType: 'service_request', getEntityId: (_, req) => req?.params?.id })
  status(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSrStatusBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.updateStatus(id, dto, scope, user); }
}
