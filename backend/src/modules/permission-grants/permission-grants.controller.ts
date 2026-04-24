import {
  Controller, Get, Post, Delete, Body, Param, Query, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString,
  IsUUID, MaxLength,
} from 'class-validator';
import { PermissionGrantsService } from './permission-grants.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';

class CreateGrantBody {
  @ApiProperty() @IsUUID() grantee_user_id: string;
  @ApiProperty({ enum: ['project','work_order','tenant'] })
  @IsEnum(['project','work_order','tenant'])
  scope_type: 'project' | 'work_order' | 'tenant';
  @ApiPropertyOptional() @IsOptional() @IsUUID() scope_id?: string;
  @ApiProperty({ type: [String] }) @IsArray() @IsString({ each: true })
  permission_keys: string[];
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) reason: string;
  @ApiProperty() @IsDateString() expires_at: string;
}

class RevokeGrantBody {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) reason?: string;
}

@ApiTags('admin')
@ApiBearerAuth('access-token')
@Controller({ path: 'admin/permission-grants', version: '1' })
export class PermissionGrantsController {
  constructor(private readonly svc: PermissionGrantsService) {}

  @Post()
  @RequirePermission('grant_permissions')
  @Audit({ action: 'create_permission_grant', module: 'admin',
           entityType: 'permission_grant', getEntityId: (r) => r?.id })
  @ApiOperation({ summary: 'Create temporary permission grant (OOO coverage)' })
  create(
    @Body() dto: CreateGrantBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() admin: JwtPayload,
  ) { return this.svc.create(dto, scope, admin); }

  @Delete(':id')
  @RequirePermission('grant_permissions')
  @Audit({ action: 'revoke_permission_grant', module: 'admin',
           entityType: 'permission_grant',
           getEntityId: (_, req) => req?.params?.id })
  revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RevokeGrantBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() admin: JwtPayload,
  ) { return this.svc.revoke(id, scope, admin, body.reason ?? ''); }

  @Get()
  @RequirePermission('grant_permissions')
  list(
    @ScopeDecorator() scope: RequestScope,
    @Query('grantee_user_id') granteeUserId?: string,
  ) { return this.svc.list(scope, granteeUserId); }
}
