import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { randomUUID } from 'crypto';

@Injectable()
export class VendorsService {
  constructor(private readonly db: DatabaseService) {}

  async create(dto: any, scope: RequestScope) {
    if (dto.code) {
      const exists = await this.db.queryOne(
        `SELECT id FROM vendors WHERE code = $1 AND tenant_id = $2`, [dto.code, scope.tenantId],
      );
      if (exists) throw new ConflictException(`Vendor code '${dto.code}' already exists`);
    }
    const [v] = await this.db.query(
      `INSERT INTO vendors (id, tenant_id, name, code, contact_email, contact_phone, address)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [randomUUID(), scope.tenantId, dto.name, dto.code ?? null,
       dto.contact_email ?? null, dto.contact_phone ?? null, dto.address ?? null],
    );
    return v;
  }

  async findAll(scope: RequestScope) {
    if (scope.vendorId) {
      return this.db.query(
        `SELECT v.*, vp.install_cost_cents, vp.uninstall_cost_cents, vp.no_show_cost_cents
         FROM vendors v
         LEFT JOIN vendor_pricing vp ON vp.vendor_id = v.id AND vp.effective_to IS NULL
         WHERE v.id = $1 AND v.tenant_id = $2 AND v.deleted_at IS NULL`,
        [scope.vendorId, scope.tenantId],
      );
    }
    return this.db.query(
      `SELECT v.*, vp.install_cost_cents, vp.uninstall_cost_cents, vp.no_show_cost_cents
       FROM vendors v
       LEFT JOIN vendor_pricing vp ON vp.vendor_id = v.id AND vp.effective_to IS NULL
       WHERE v.tenant_id = $1 AND v.deleted_at IS NULL ORDER BY v.name ASC`,
      [scope.tenantId],
    );
  }

  async findOne(id: string, scope: RequestScope) {
    const v = await this.db.queryOne(
      `SELECT v.*, vp.install_cost_cents, vp.uninstall_cost_cents, vp.no_show_cost_cents, vp.currency
       FROM vendors v
       LEFT JOIN vendor_pricing vp ON vp.vendor_id = v.id AND vp.effective_to IS NULL
       WHERE v.id = $1 AND v.tenant_id = $2 AND v.deleted_at IS NULL`,
      [id, scope.tenantId],
    );
    if (!v) throw new NotFoundException('Vendor not found');
    return v;
  }

  async update(id: string, dto: any, scope: RequestScope) {
    await this.findOne(id, scope);
    const [v] = await this.db.query(
      `UPDATE vendors SET
         name = COALESCE($1, name), contact_email = COALESCE($2, contact_email),
         contact_phone = COALESCE($3, contact_phone), address = COALESCE($4, address)
       WHERE id = $5 AND tenant_id = $6 RETURNING *`,
      [dto.name, dto.contact_email, dto.contact_phone, dto.address, id, scope.tenantId],
    );
    return v;
  }

  async updatePricing(id: string, dto: {
    install_cost_cents: number; uninstall_cost_cents: number;
    no_show_cost_cents: number; effective_from: string;
  }, scope: RequestScope, createdBy: string) {
    await this.findOne(id, scope);

    // Close existing active pricing
    await this.db.execute(
      `UPDATE vendor_pricing SET effective_to = $1::date - 1
       WHERE vendor_id = $2 AND effective_to IS NULL`,
      [dto.effective_from, id],
    );

    const [pricing] = await this.db.query(
      `INSERT INTO vendor_pricing
         (id, vendor_id, tenant_id, install_cost_cents, uninstall_cost_cents, no_show_cost_cents, effective_from, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [randomUUID(), id, scope.tenantId, dto.install_cost_cents,
       dto.uninstall_cost_cents, dto.no_show_cost_cents, dto.effective_from, createdBy],
    );
    return pricing;
  }

  async getActivePricing(vendorId: string, tenantId: string) {
    return this.db.queryOne(
      `SELECT * FROM vendor_pricing
       WHERE vendor_id = $1 AND tenant_id = $2 AND effective_to IS NULL
       ORDER BY effective_from DESC LIMIT 1`,
      [vendorId, tenantId],
    );
  }
}
