import {
  Controller, Post, Get, Delete, Body, Param, ParseUUIDPipe, Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Request } from 'express';
import { IsString, IsUUID, IsOptional, IsInt, Min, Max, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ImpersonationService } from './impersonation.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';

class StartImpersonationBody {
  @ApiProperty() @IsUUID() target_user_id: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) reason: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(5) @Max(240)
  duration_minutes?: number;
}

@ApiTags('admin')
@ApiBearerAuth('access-token')
@Controller({ path: 'admin/view-as', version: '1' })
export class ImpersonationController {
  constructor(private readonly svc: ImpersonationService) {}

  @Post()
  @RequirePermission('impersonate_user')
  @Audit({ action: 'view_as_start', module: 'admin', entityType: 'user',
           getEntityId: (_, req) => req?.body?.target_user_id })
  @ApiOperation({ summary: 'Start an admin View As session' })
  start(
    @Body() dto: StartImpersonationBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() admin: JwtPayload,
    @Req() req: Request,
  ) {
    return this.svc.start(dto, scope, admin, req.ip, req.get('user-agent') ?? undefined);
  }

  @Delete(':id')
  @RequirePermission('impersonate_user')
  @Audit({ action: 'view_as_end', module: 'admin', entityType: 'impersonation_session',
           getEntityId: (_, req) => req?.params?.id })
  end(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() admin: JwtPayload,
  ) {
    return this.svc.end(id, scope, admin.sub);
  }

  @Get()
  @RequirePermission('impersonate_user')
  @ApiOperation({ summary: 'List active View As sessions in this tenant' })
  list(@ScopeDecorator() scope: RequestScope) {
    return this.svc.listActive(scope);
  }
}
