import {
  Controller, Get, Patch, Body, Param, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { TeamService } from './team.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';

class SetTeamLeadBody { @ApiProperty() @IsBoolean() is_team_lead: boolean; }
class SetManagerBody  { @ApiPropertyOptional() @IsOptional() @IsUUID() manager_id?: string | null; }

@ApiTags('team')
@ApiBearerAuth('access-token')
@Controller({ path: 'team', version: '1' })
export class TeamController {
  constructor(private readonly svc: TeamService) {}

  @Get('me')
  @ApiOperation({ summary: 'Aggregated rollup for the current IL' })
  rollup(@ScopeDecorator() scope: RequestScope, @CurrentUser() user: JwtPayload) {
    return this.svc.teamRollup(scope, user);
  }

  @Get('me/members')
  members(@ScopeDecorator() scope: RequestScope, @CurrentUser() user: JwtPayload) {
    return this.svc.listMyTeam(scope, user);
  }

  @Get('me/projects')
  projects(@ScopeDecorator() scope: RequestScope, @CurrentUser() user: JwtPayload) {
    return this.svc.teamProjects(scope, user);
  }

  @Patch('users/:id/team-lead')
  @RequirePermission('manage_users')
  @Audit({ action: 'set_team_lead', module: 'team', entityType: 'user',
           getEntityId: (_, req) => req?.params?.id })
  setTeamLead(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SetTeamLeadBody,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.setTeamLead(id, body.is_team_lead, scope); }

  @Patch('users/:id/manager')
  @RequirePermission('manage_users')
  @Audit({ action: 'set_user_manager', module: 'team', entityType: 'user',
           getEntityId: (_, req) => req?.params?.id })
  setManager(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SetManagerBody,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.setManager(id, body.manager_id ?? null, scope); }
}
