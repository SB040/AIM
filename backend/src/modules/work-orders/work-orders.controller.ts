import {
  Controller, Get, Post, Patch, Body, Param, Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { WorkOrdersService } from './work-orders.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';
import {
  CreateWorkOrderDto, UpdateWorkOrderDto,
  AssignWorkOrderVendorDto, ChangeWorkOrderStatusDto,
  WorkOrderListQueryDto,
} from './dto/work-order.dto';

@ApiTags('work-orders')
@ApiBearerAuth('access-token')
@Controller({ path: 'work-orders', version: '1' })
export class WorkOrdersController {
  constructor(private readonly svc: WorkOrdersService) {}

  @Post()
  @RequirePermission('assign_vendor')
  @Audit({ action: 'create_work_order', module: 'work_orders', entityType: 'work_order', getEntityId: (r) => r?.id })
  @ApiOperation({ summary: 'Create a Work Order under a project' })
  create(
    @Body() dto: CreateWorkOrderDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) { return this.svc.create(dto, scope, user.sub); }

  @Get()
  @RequirePermission('view_project')
  @ApiOperation({ summary: 'List Work Orders' })
  findAll(@Query() q: WorkOrderListQueryDto, @ScopeDecorator() scope: RequestScope) {
    return this.svc.findAll(q, scope);
  }

  @Get(':id')
  @RequirePermission('view_project')
  findOne(@Param('id', ParseUUIDPipe) id: string, @ScopeDecorator() scope: RequestScope) {
    return this.svc.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission('edit_project')
  @Audit({ action: 'update_work_order', module: 'work_orders', entityType: 'work_order', getEntityId: (r) => r?.id })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkOrderDto,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.update(id, dto, scope); }

  @Post(':id/vendor')
  @RequirePermission('assign_vendor')
  @Audit({ action: 'assign_work_order_vendor', module: 'work_orders', entityType: 'work_order',
           getEntityId: (_, req) => req?.params?.id })
  @ApiOperation({ summary: 'Assign vendor — triggers Coupa PO draft' })
  assignVendor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignWorkOrderVendorDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) { return this.svc.assignVendor(id, dto, scope, user.sub); }

  @Patch(':id/status')
  @RequirePermission('change_project_status')
  @Audit({ action: 'change_work_order_status', module: 'work_orders', entityType: 'work_order',
           getEntityId: (_, req) => req?.params?.id })
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeWorkOrderStatusDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) { return this.svc.changeStatus(id, dto, scope, user.sub); }
}
