import {
  Controller, Get, Post, Patch, Body, Param, ParseUUIDPipe,
  Query, Res, UseInterceptors, UploadedFile, BadRequestException, HttpCode, HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Response } from 'express';
import { TasksService, CompleteTaskDto, NoShowDto } from './tasks.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Public } from '../auth/decorators/public.decorator';
import { IsString, IsOptional, IsBoolean, IsArray, IsNumber, IsDateString } from 'class-validator';

class AssignVendorDto { @IsString() vendor_id: string; }
class ScheduleTaskDto {
  @IsDateString() scheduled_date: string;
  @IsOptional() @IsString() scheduled_time?: string;
  @IsOptional() @IsString() technician_id?: string;
}
class UpdateStatusDto { @IsString() status: string; }

@ApiTags('tasks')
@ApiBearerAuth('access-token')
@Controller({ path: 'projects/:projectId/tasks', version: '1' })
export class TasksController {
  constructor(private readonly svc: TasksService) {}

  @Post('generate')
  @RequirePermission('generate_tasks')
  @ApiOperation({ summary: 'Auto-generate tasks from vehicle device requirements' })
  generate(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.generateTasksForProject(projectId, scope);
  }

  @Get()
  @RequirePermission('view_tasks')
  @ApiOperation({ summary: 'List project tasks (vendor-scoped automatically)' })
  findAll(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() query: any,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.findAll(projectId, scope, query);
  }

  @Get('export')
  @RequirePermission('download_tasks_csv')
  @ApiOperation({ summary: 'Download tasks as CSV' })
  async exportCsv(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @ScopeDecorator() scope: RequestScope,
    @Res() res: Response,
  ) {
    const csv = await this.svc.exportCsv(projectId, scope);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="tasks-${projectId}.csv"`);
    res.send(csv);
  }

  @Post('schedule/upload')
  @RequirePermission('upload_schedule')
  @ApiOperation({ summary: 'Upload schedule CSV (vendor)' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  uploadSchedule(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @UploadedFile() file: Express.Multer.File,
    @ScopeDecorator() scope: RequestScope,
  ) {
    if (!file) throw new BadRequestException('CSV file is required');
    return this.svc.uploadSchedule(projectId, file.buffer, scope);
  }

  @Get(':id')
  @RequirePermission('view_tasks')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.findOne(id, scope);
  }

  @Patch(':id/assign-vendor')
  @RequirePermission('assign_task')
  assignVendor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignVendorDto,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.assignVendor(id, dto.vendor_id, scope);
  }

  @Patch(':id/schedule')
  @RequirePermission('upload_schedule')
  schedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ScheduleTaskDto,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.schedule(id, dto, scope);
  }

  @Patch(':id/status')
  @RequirePermission('update_task_status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStatusDto,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.updateStatus(id, dto.status as any, scope);
  }

  @Post(':id/complete')
  @RequirePermission('complete_task')
  @ApiOperation({ summary: 'Submit task completion (installer API — 5-point validation)' })
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteTaskDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.complete(id, dto, scope, user.sub);
  }

  @Post(':id/no-show')
  @RequirePermission('mark_no_show')
  @ApiOperation({ summary: 'Mark task as no-show' })
  noShow(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: NoShowDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.markNoShow(id, dto, scope, user.sub);
  }
}
