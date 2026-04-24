import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { randomUUID } from 'crypto';

@Injectable()
export class TechniciansService {
  constructor(private readonly db: DatabaseService) {}

  async create(dto: any, scope: RequestScope) {
    const [t] = await this.db.query(
      `INSERT INTO technicians (id, tenant_id, vendor_id, user_id, full_name, email, phone, employee_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [randomUUID(), scope.tenantId, dto.vendor_id ?? null, dto.user_id ?? null,
       dto.full_name, dto.email ?? null, dto.phone ?? null, dto.employee_id ?? null],
    );
    return t;
  }

  async findAll(scope: RequestScope) {
    const vendorFilter = scope.vendorId ? `AND t.vendor_id = '${scope.vendorId}'` : '';
    return this.db.query(
      `SELECT t.*, v.name AS vendor_name FROM technicians t
       LEFT JOIN vendors v ON v.id = t.vendor_id
       WHERE t.tenant_id = $1 AND t.deleted_at IS NULL ${vendorFilter}
       ORDER BY t.full_name ASC`,
      [scope.tenantId],
    );
  }

  async findOne(id: string, scope: RequestScope) {
    const t = await this.db.queryOne(
      `SELECT t.*, v.name AS vendor_name FROM technicians t
       LEFT JOIN vendors v ON v.id = t.vendor_id
       WHERE t.id = $1 AND t.tenant_id = $2 AND t.deleted_at IS NULL`,
      [id, scope.tenantId],
    );
    if (!t) throw new NotFoundException('Technician not found');
    return t;
  }

  async getSchedule(id: string, scope: RequestScope) {
    await this.findOne(id, scope);
    return this.db.query(
      `SELECT t.id, t.type, t.status, t.scheduled_date, t.scheduled_time,
              v.vin, v.make, v.model, v.location_name,
              p.name AS project_name
       FROM tasks t
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN projects p ON p.id = t.project_id
       WHERE t.technician_id = $1 AND t.tenant_id = $2
         AND t.status IN ('scheduled', 'in_progress')
       ORDER BY t.scheduled_date ASC, t.scheduled_time ASC`,
      [id, scope.tenantId],
    );
  }
}
