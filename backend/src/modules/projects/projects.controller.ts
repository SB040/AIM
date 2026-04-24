import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query, ParseUUIDPipe, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import {
  CreateProjectDto, UpdateProjectDto,
  ChangeProjectStatusDto, AssignVendorDto, AssignAssigneeDto,
  ProjectListQueryDto,
} from './dto/project.dto';
import { Audit } from '../../common/interceptors/audit.interceptor';

@ApiTags('projects')
@ApiBearerAuth('access-token')
@Controller({ path: 'projects', version: '1' })
export class ProjectsController {
  constructor(private readonly svc: ProjectsService) {}

  @Post()
  @RequirePermission('create_project')
  @Audit({ action: 'create_project', module: 'projects', entityType: 'project', getEntityId: (r) => r?.id })
  @ApiOperation({ summary: 'Create a new installation project' })
  create(
    @Body() dto: CreateProjectDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.create(dto, scope, user.sub);
  }

  @Get()
  @RequirePermission('view_project')
  @ApiOperation({ summary: 'List projects (paginated, filtered)' })
  findAll(
    @Query() query: ProjectListQueryDto,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.findAll(query, scope);
  }

  @Get(':id')
  @RequirePermission('view_project')
  @ApiOperation({ summary: 'Get project detail' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission('edit_project')
  @Audit({ action: 'update_project', module: 'projects', entityType: 'project', getEntityId: (r) => r?.id })
  @ApiOperation({ summary: 'Update project details' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.update(id, dto, scope);
  }

  @Patch(':id/status')
  @RequirePermission('change_project_status')
  @Audit({ action: 'change_project_status', module: 'projects', entityType: 'project', getEntityId: (r) => r?.id })
  @ApiOperation({ summary: 'Advance project status state machine' })
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeProjectStatusDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.changeStatus(id, dto, scope, user.sub);
  }

  @Post(':id/vendors')
  @RequirePermission('assign_vendor')
  @Audit({ action: 'assign_vendor', module: 'projects', entityType: 'project', getEntityId: (_, req) => req?.params?.id })
  @ApiOperation({ summary: 'Assign vendor to project' })
  assignVendor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignVendorDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.assignVendor(id, dto, scope, user.sub);
  }

  @Post(':id/assignee')
  @RequirePermission('assign_vendor')
  @Audit({ action: 'assign_project_owner', module: 'projects', entityType: 'project', getEntityId: (_, req) => req?.params?.id })
  @ApiOperation({ summary: 'Assign a PM/owner to the project (IL action)' })
  assignAssignee(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignAssigneeDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.assignAssignee(id, dto, scope, user.sub);
  }

  @Delete(':id/vendors/:vendorId')
  @RequirePermission('assign_vendor')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove vendor from project' })
  removeVendor(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('vendorId', ParseUUIDPipe) vendorId: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.removeVendor(id, vendorId, scope);
  }

  @Get(':id/timeline')
  @RequirePermission('view_project')
  @ApiOperation({ summary: 'Project event timeline (from audit log)' })
  timeline(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.getTimeline(id, scope);
  }

  @Delete(':id')
  @RequirePermission('delete_project')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete project (Admin only)' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.softDelete(id, scope);
  }
}
