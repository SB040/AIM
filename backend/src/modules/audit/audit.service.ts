import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { stringify } from 'csv-stringify/sync';

export interface AuditQueryDto {
  entity_type?: string;
  entity_id?: string;
  actor_id?: string;
  action?: string;
  module?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AuditService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(query: AuditQueryDto, scope: RequestScope) {
    const page  = Math.max(1, query.page ?? 1);
    const limit = Math.min(200, Math.max(1, query.limit ?? 50));
    const offset = (page - 1) * limit;

    const conditions = ['tenant_id = $1'];
    const params: unknown[] = [scope.tenantId];
    let idx = 2;

    if (query.entity_type) { conditions.push(`entity_type = $${idx++}`); params.push(query.entity_type); }
    if (query.entity_id)   { conditions.push(`entity_id = $${idx++}`);   params.push(query.entity_id); }
    if (query.actor_id)    { conditions.push(`actor_id = $${idx++}`);     params.push(query.actor_id); }
    if (query.action)      { conditions.push(`action = $${idx++}`);       params.push(query.action); }
    if (query.module)      { conditions.push(`module = $${idx++}`);       params.push(query.module); }
    if (query.from)        { conditions.push(`created_at >= $${idx++}`);  params.push(query.from); }
    if (query.to)          { conditions.push(`created_at <= $${idx++}`);  params.push(query.to); }

    const where = conditions.join(' AND ');

    // Explicit raw SQL — audit queries are always explicit
    const [{ total }] = await this.db.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM audit_logs WHERE ${where}`, params,
    );

    const rows = await this.db.query(
      `SELECT id, actor_id, actor_email, actor_type, action, module,
              entity_type, entity_id, before_state, after_state,
              ip_address, correlation_id, created_at
       FROM audit_logs
       WHERE ${where}
       ORDER BY created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset],
    );

    return {
      items: rows,
      pagination: { page, limit, total: parseInt(total), pages: Math.ceil(parseInt(total) / limit) },
    };
  }

  async findOne(id: string, scope: RequestScope) {
    return this.db.queryOne(
      `SELECT * FROM audit_logs WHERE id = $1 AND tenant_id = $2`,
      [id, scope.tenantId],
    );
  }

  async exportCsv(query: AuditQueryDto, scope: RequestScope): Promise<string> {
    const result = await this.findAll({ ...query, limit: 10000, page: 1 }, scope);
    return stringify(result.items.map(r => ({
      id: r.id, timestamp: r.created_at, actor: r.actor_email,
      action: r.action, module: r.module, entity_type: r.entity_type,
      entity_id: r.entity_id, ip_address: r.ip_address, correlation_id: r.correlation_id,
    })), { header: true });
  }
}
