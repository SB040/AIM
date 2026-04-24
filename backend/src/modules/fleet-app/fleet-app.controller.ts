import {
  Controller, Get, Post, Body, Param, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString, IsOptional, IsInt, ArrayNotEmpty } from 'class-validator';
import { FleetAppService } from './fleet-app.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';

class FleetVehicleDto {
  @ApiProperty() @IsString() vin: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() make?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() model?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsInt() year?: number;
  @ApiProperty({ required: false }) @IsOptional() @IsString() license_plate?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() location_name?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() fleet_external_id?: string;
}

class SyncPullBody {
  @ApiProperty({ type: [FleetVehicleDto] }) @IsArray() vehicles: FleetVehicleDto[];
}

class LinkBody {
  @ApiProperty({ type: [String] }) @IsArray() @ArrayNotEmpty() @IsString({ each: true })
  vins: string[];
}

@ApiTags('fleet-app')
@ApiBearerAuth('access-token')
@Controller({ path: 'fleet-app', version: '1' })
export class FleetAppController {
  constructor(private readonly svc: FleetAppService) {}

  @Get('customers/:customerId/vehicles')
  @RequirePermission('view_project')
  list(
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.listFleetVehicles(scope, customerId); }

  @Post('customers/:customerId/sync')
  @RequirePermission('view_project')
  @Audit({ action: 'fleet_sync_pull', module: 'fleet_app',
           entityType: 'customer', getEntityId: (_, req) => req?.params?.customerId })
  @ApiOperation({ summary: 'Stub: ingest a list of vehicles as if pulled from the Fleet App' })
  sync(
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body() body: SyncPullBody,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.syncPull(scope, customerId, body.vehicles); }

  @Post('projects/:projectId/link')
  @RequirePermission('edit_project')
  @Audit({ action: 'fleet_link_project', module: 'fleet_app',
           entityType: 'project', getEntityId: (_, req) => req?.params?.projectId })
  @ApiOperation({ summary: 'Link selected fleet VINs into a project as vehicle rows' })
  link(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: LinkBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.linkToProject(projectId, body.vins, scope, user.sub); }

  @Get('customers/:customerId/sync-log')
  @RequirePermission('view_project')
  log(
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.listSyncLog(scope, customerId); }
}
