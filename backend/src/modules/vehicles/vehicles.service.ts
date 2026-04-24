import {
  Injectable, NotFoundException, BadRequestException,
  ConflictException, ForbiddenException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { randomUUID } from 'crypto';
import { parse } from 'csv-parse/sync';

export interface VehicleCsvRow {
  vin: string;
  make?: string;
  model?: string;
  year?: string;
  location_name?: string;
  location_address?: string;
  device_type_codes?: string;       // comma-separated: 'GPS_TRACKER,DASHCAM'
  is_replacement?: string;          // 'true' | 'false'
  existing_serial?: string;
  license_plate?: string;
}

export interface BulkUploadResult {
  inserted: number;
  skipped: number;
  errors: Array<{ row: number; vin?: string; error: string }>;
}

const VIN_REGEX = /^[A-HJ-NPR-Z0-9]{17}$/;

@Injectable()
export class VehiclesService {
  constructor(private readonly db: DatabaseService) {}

  async bulkUploadCsv(
    projectId: string,
    fileBuffer: Buffer,
    scope: RequestScope,
    uploadedBy: string,
  ): Promise<BulkUploadResult> {
    const project = await this.db.queryOne(
      `SELECT id, customer_id, status FROM projects
       WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [projectId, scope.tenantId],
    );
    if (!project) throw new NotFoundException('Project not found');
    if (!['draft', 'active'].includes(project.status)) {
      throw new BadRequestException(`Cannot upload vehicles to a project with status '${project.status}'`);
    }

    let rows: VehicleCsvRow[];
    try {
      rows = parse(fileBuffer.toString('utf-8'), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      }) as VehicleCsvRow[];
    } catch (e) {
      throw new BadRequestException(`CSV parse error: ${(e as Error).message}`);
    }

    if (rows.length === 0) throw new BadRequestException('CSV file is empty');
    if (rows.length > 5000) throw new BadRequestException('Maximum 5,000 rows per upload');

    const batchId = randomUUID();
    const result: BulkUploadResult = { inserted: 0, skipped: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 2; // 1-indexed + header row

      // Validate VIN
      const vin = (row.vin ?? '').trim().toUpperCase();
      if (!vin) {
        result.errors.push({ row: rowNum, error: 'Missing VIN' });
        continue;
      }
      if (!VIN_REGEX.test(vin)) {
        result.errors.push({ row: rowNum, vin, error: `Invalid VIN format: ${vin}` });
        continue;
      }

      // Check VIN uniqueness
      const existing = await this.db.queryOne(
        `SELECT id, project_id FROM vehicles WHERE vin = $1`, [vin],
      );
      if (existing) {
        result.errors.push({ row: rowNum, vin, error: `VIN already exists in project ${existing.project_id}` });
        result.skipped++;
        continue;
      }

      try {
        const vehicleId = randomUUID();
        await this.db.execute(
          `INSERT INTO vehicles
             (id, tenant_id, project_id, customer_id, vin, make, model, year,
              location_name, location_address, license_plate, status, upload_batch_id,
              original_row, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'pending',$12,$13,$14)`,
          [
            vehicleId, scope.tenantId, projectId, project.customer_id,
            vin, row.make ?? null, row.model ?? null,
            row.year ? parseInt(row.year, 10) : null,
            row.location_name ?? null, row.location_address ?? null,
            row.license_plate ?? null, batchId,
            JSON.stringify(row), uploadedBy,
          ],
        );

        // Create device requirements
        const deviceTypes = (row.device_type_codes ?? '').split(',').map(s => s.trim()).filter(Boolean);
        const isReplacement = row.is_replacement?.toLowerCase() === 'true';

        for (const typeCode of deviceTypes) {
          await this.db.execute(
            `INSERT INTO vehicle_device_requirements
               (id, vehicle_id, project_id, tenant_id, device_type_code, is_replacement, existing_serial)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [
              randomUUID(), vehicleId, projectId, scope.tenantId,
              typeCode, isReplacement, row.existing_serial ?? null,
            ],
          );
        }

        result.inserted++;
      } catch (e) {
        result.errors.push({ row: rowNum, vin, error: (e as Error).message });
      }
    }

    // Auto-activate project if it was draft
    if (project.status === 'draft' && result.inserted > 0) {
      await this.db.execute(
        `UPDATE projects SET status = 'active', activated_at = NOW(),
                             total_vehicles = (SELECT COUNT(*) FROM vehicles WHERE project_id = $1 AND deleted_at IS NULL)
         WHERE id = $1`,
        [projectId],
      );
    } else if (result.inserted > 0) {
      await this.db.execute(
        `UPDATE projects SET total_vehicles = (SELECT COUNT(*) FROM vehicles WHERE project_id = $1 AND deleted_at IS NULL)
         WHERE id = $1`,
        [projectId],
      );
    }

    return result;
  }

  async findAll(projectId: string, scope: RequestScope) {
    return this.db.query(
      `SELECT v.*,
              (SELECT json_agg(json_build_object(
                'device_type_code', vdr.device_type_code,
                'is_replacement', vdr.is_replacement,
                'quantity', vdr.quantity
              )) FROM vehicle_device_requirements vdr WHERE vdr.vehicle_id = v.id) AS device_requirements,
              (SELECT json_agg(json_build_object(
                'id', t.id, 'type', t.type, 'status', t.status,
                'device_type_code', t.device_type_code, 'device_serial', t.device_serial
              )) FROM tasks t WHERE t.vehicle_id = v.id AND t.deleted_at IS NULL) AS tasks
       FROM vehicles v
       WHERE v.project_id = $1 AND v.tenant_id = $2 AND v.deleted_at IS NULL
       ORDER BY v.created_at ASC`,
      [projectId, scope.tenantId],
    );
  }

  async findOne(id: string, scope: RequestScope) {
    const vehicle = await this.db.queryOne(
      `SELECT v.*,
              (SELECT json_agg(t.*) FROM tasks t WHERE t.vehicle_id = v.id AND t.deleted_at IS NULL) AS tasks,
              (SELECT json_agg(vid.*) FROM vehicle_installed_devices vid WHERE vid.vehicle_id = v.id) AS installed_devices
       FROM vehicles v
       WHERE v.id = $1 AND v.tenant_id = $2 AND v.deleted_at IS NULL`,
      [id, scope.tenantId],
    );
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    if (scope.customerId && vehicle.customer_id !== scope.customerId) {
      throw new ForbiddenException('Access denied');
    }
    return vehicle;
  }

  async updateLocation(id: string, dto: { location_name: string; location_address: string }, scope: RequestScope) {
    const vehicle = await this.findOne(id, scope);
    const [updated] = await this.db.query(
      `UPDATE vehicles SET location_name = $1, location_address = $2 WHERE id = $3 AND tenant_id = $4 RETURNING *`,
      [dto.location_name, dto.location_address, id, scope.tenantId],
    );
    return updated;
  }

  async requestLocationChange(
    vehicleId: string,
    dto: { new_location_name: string; new_location_address: string; reason?: string },
    scope: RequestScope,
    requestedBy: string,
  ) {
    const vehicle = await this.findOne(vehicleId, scope);
    const [req] = await this.db.query(
      `INSERT INTO location_change_requests
         (id, tenant_id, vehicle_id, project_id, requested_by,
          current_location_name, current_location_address,
          new_location_name, new_location_address, reason)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        randomUUID(), scope.tenantId, vehicleId, vehicle.project_id,
        requestedBy, vehicle.location_name, vehicle.location_address,
        dto.new_location_name, dto.new_location_address, dto.reason ?? null,
      ],
    );
    return req;
  }

  async reviewLocationChange(
    requestId: string,
    dto: { status: 'approved' | 'rejected'; review_notes?: string },
    scope: RequestScope,
    reviewedBy: string,
  ) {
    const lcr = await this.db.queryOne(
      `SELECT * FROM location_change_requests WHERE id = $1 AND tenant_id = $2`,
      [requestId, scope.tenantId],
    );
    if (!lcr) throw new NotFoundException('Location change request not found');
    if (lcr.status !== 'pending') throw new BadRequestException('Request already reviewed');

    await this.db.execute(
      `UPDATE location_change_requests SET status=$1, reviewed_by=$2, reviewed_at=NOW(), review_notes=$3 WHERE id=$4`,
      [dto.status, reviewedBy, dto.review_notes ?? null, requestId],
    );

    if (dto.status === 'approved') {
      await this.db.execute(
        `UPDATE vehicles SET location_name=$1, location_address=$2 WHERE id=$3`,
        [lcr.new_location_name, lcr.new_location_address, lcr.vehicle_id],
      );
    }
    return { id: requestId, status: dto.status };
  }
}
