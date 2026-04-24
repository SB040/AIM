import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { randomUUID } from 'crypto';

@Injectable()
export class MessagingService {
  constructor(private readonly db: DatabaseService) {}

  async sendMessage(projectId: string, body: string, scope: RequestScope, senderId: string) {
    const senderType =
      scope.userType === 'vendor'   ? 'vendor' :
      scope.userType === 'customer' ? 'customer' : 'internal';

    // Verify project access
    const project = await this.db.queryOne(
      `SELECT id, customer_id FROM projects WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [projectId, scope.tenantId],
    );
    if (!project) throw new NotFoundException('Project not found');
    if (scope.customerId && project.customer_id !== scope.customerId) {
      throw new ForbiddenException('Access denied');
    }

    const [msg] = await this.db.query(
      `INSERT INTO messages (id, tenant_id, project_id, sender_id, sender_type, body)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [randomUUID(), scope.tenantId, projectId, senderId, senderType, body],
    );
    return msg;
  }

  async getMessages(projectId: string, scope: RequestScope) {
    const project = await this.db.queryOne(
      `SELECT customer_id FROM projects WHERE id = $1 AND tenant_id = $2`, [projectId, scope.tenantId],
    );
    if (!project) throw new NotFoundException('Project not found');
    if (scope.customerId && project.customer_id !== scope.customerId) throw new ForbiddenException('Access denied');

    return this.db.query(
      `SELECT m.*, u.full_name AS sender_name FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.project_id = $1 AND m.tenant_id = $2
       ORDER BY m.created_at ASC`,
      [projectId, scope.tenantId],
    );
  }

  async markRead(projectId: string, scope: RequestScope, userId: string) {
    await this.db.execute(
      `UPDATE messages SET is_read = true, read_at = NOW()
       WHERE project_id = $1 AND tenant_id = $2 AND sender_id != $3 AND is_read = false`,
      [projectId, scope.tenantId, userId],
    );
    return { marked_read: true };
  }
}
