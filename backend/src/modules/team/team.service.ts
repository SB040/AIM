import {
  Injectable, ForbiddenException, NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

/**
 * Team / Implementation Leader queries.
 *
 * An IL is a user with `is_team_lead = true`. Their team is every user with
 * `manager_id = il.id`. This module exposes aggregated views (project counts,
 * SLA-at-risk, open escalations) over the IL's team.
 */
@Injectable()
export class TeamService {
  constructor(private readonly db: DatabaseService) {}

  async setTeamLead(userId: string, isLead: boolean, scope: RequestScope) {
    const user = await this.db.queryOne(
      `SELECT id FROM users WHERE id = $1 AND tenant_id = $2`,
      [userId, scope.tenantId],
    );
    if (!user) throw new NotFoundException('User not found');
    await this.db.execute(
      `UPDATE users SET is_team_lead = $1 WHERE id = $2 AND tenant_id = $3`,
      [isLead, userId, scope.tenantId],
    );
    return { id: userId, is_team_lead: isLead };
  }

  async setManager(userId: string, managerId: string | null, scope: RequestScope) {
    const user = await this.db.queryOne(
      `SELECT id FROM users WHERE id = $1 AND tenant_id = $2`,
      [userId, scope.tenantId],
    );
    if (!user) throw new NotFoundException('User not found');
    if (managerId) {
      const mgr = await this.db.queryOne(
        `SELECT id, is_team_lead FROM users
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [managerId, scope.tenantId],
      );
      if (!mgr) throw new NotFoundException('Manager not found');
    }
    await this.db.execute(
      `UPDATE users SET manager_id = $1 WHERE id = $2 AND tenant_id = $3`,
      [managerId, userId, scope.tenantId],
    );
    return { id: userId, manager_id: managerId };
  }

  async listMyTeam(scope: RequestScope, user: JwtPayload) {
    const lead = await this.db.queryOne<{ is_team_lead: boolean }>(
      `SELECT is_team_lead FROM users WHERE id = $1`, [user.sub],
    );
    if (!lead?.is_team_lead) throw new ForbiddenException('Not a team lead');

    return this.db.query(
      `SELECT u.id, u.full_name, u.email, u.user_type, u.last_login_at,
              (SELECT COUNT(*) FROM projects p
                WHERE p.assignee_id = u.id AND p.deleted_at IS NULL
                  AND p.status NOT IN ('completed','closed','cancelled','opp_closed_lost')
              ) AS active_projects,
              (SELECT COUNT(*) FROM projects p
                WHERE p.assignee_id = u.id AND p.deleted_at IS NULL
                  AND p.sla_at_risk = true
              ) AS sla_at_risk_projects,
              (SELECT COUNT(*) FROM escalations e
                WHERE e.raised_to_user_id = u.id AND e.status = 'open'
              ) AS open_escalations
         FROM users u
        WHERE u.manager_id = $1 AND u.tenant_id = $2 AND u.deleted_at IS NULL
     ORDER BY u.full_name`,
      [user.sub, scope.tenantId],
    );
  }

  async teamRollup(scope: RequestScope, user: JwtPayload) {
    const lead = await this.db.queryOne<{ is_team_lead: boolean }>(
      `SELECT is_team_lead FROM users WHERE id = $1`, [user.sub],
    );
    if (!lead?.is_team_lead) throw new ForbiddenException('Not a team lead');

    const counts = await this.db.queryOne<any>(
      `WITH team AS (
         SELECT id FROM users WHERE manager_id = $1 AND tenant_id = $2 AND deleted_at IS NULL
       )
       SELECT
         (SELECT COUNT(*) FROM projects p
            WHERE p.assignee_id IN (SELECT id FROM team)
              AND p.deleted_at IS NULL
              AND p.status NOT IN ('completed','closed','cancelled','opp_closed_lost')
         ) AS active_projects,
         (SELECT COUNT(*) FROM projects p
            WHERE p.assignee_id IN (SELECT id FROM team)
              AND p.deleted_at IS NULL
              AND p.sla_at_risk = true
         ) AS sla_at_risk,
         (SELECT COUNT(*) FROM projects p
            WHERE p.assignee_id IN (SELECT id FROM team)
              AND p.status = 'completed'
              AND p.completed_at >= NOW() - INTERVAL '30 days'
         ) AS completed_30d,
         (SELECT COUNT(*) FROM escalations e
            WHERE e.raised_to_user_id = $1 AND e.status = 'open'
         ) AS my_open_escalations,
         (SELECT COUNT(*) FROM no_shows ns
            WHERE ns.project_id IN (
               SELECT p.id FROM projects p
                WHERE p.assignee_id IN (SELECT id FROM team)
            ) AND ns.reported_at > NOW() - INTERVAL '7 days'
         ) AS no_shows_7d`,
      [user.sub, scope.tenantId],
    );

    return counts ?? {
      active_projects: 0, sla_at_risk: 0, completed_30d: 0,
      my_open_escalations: 0, no_shows_7d: 0,
    };
  }

  /** Lists projects in the team (for IL triage queues). */
  async teamProjects(scope: RequestScope, user: JwtPayload) {
    const lead = await this.db.queryOne<{ is_team_lead: boolean }>(
      `SELECT is_team_lead FROM users WHERE id = $1`, [user.sub],
    );
    if (!lead?.is_team_lead) throw new ForbiddenException('Not a team lead');

    return this.db.query(
      `SELECT p.id, p.name, p.status, p.sla_at_risk, p.sla_at_risk_reason,
              p.assignee_id, u.full_name AS assignee_name,
              p.sla_date, p.forecasted_end_date, p.completion_pct
         FROM projects p
    LEFT JOIN users u ON u.id = p.assignee_id
        WHERE p.tenant_id = $1
          AND p.deleted_at IS NULL
          AND (p.assignee_id IS NULL
            OR p.assignee_id IN (
              SELECT id FROM users WHERE manager_id = $2 AND tenant_id = $1
            ))
     ORDER BY p.sla_at_risk DESC, p.sla_date ASC NULLS LAST`,
      [scope.tenantId, user.sub],
    );
  }
}
