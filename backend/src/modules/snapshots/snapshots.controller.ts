import {
  Controller, Post, Get, Param, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { SnapshotsService } from './snapshots.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';

@ApiTags('snapshots')
@ApiBearerAuth('access-token')
@Controller({ path: 'projects/:projectId/snapshots', version: '1' })
export class ProjectSnapshotsController {
  constructor(private readonly svc: SnapshotsService) {}

  @Post()
  @RequirePermission('view_project')
  @Audit({ action: 'generate_completion_snapshot', module: 'snapshots',
           entityType: 'project', getEntityId: (_, req) => req?.params?.projectId })
  @ApiOperation({ summary: 'Generate a completion snapshot for the project' })
  generate(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.generate(projectId, scope, user.sub); }

  @Get()
  @RequirePermission('view_project')
  list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.listForProject(projectId, scope); }
}

@ApiTags('snapshots')
@ApiBearerAuth('access-token')
@Controller({ path: 'snapshots', version: '1' })
export class SnapshotsController {
  constructor(private readonly svc: SnapshotsService) {}

  @Get(':id')
  @RequirePermission('view_project')
  one(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.getOne(id, scope); }
}
