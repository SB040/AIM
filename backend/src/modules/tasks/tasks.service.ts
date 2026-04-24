import {
  Injectable, NotFoundException, BadRequestException,
  ForbiddenException, ConflictException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { randomUUID } from 'crypto';

type TaskStatus = 'pending'|'assigned'|'scheduled'|'in_progress'|'completed'|'failed'|'no_show';

const VALID_TASK_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  pending:     ['assigned'],
  assigned:    ['scheduled', 'pending'],
  scheduled:   ['in_progress', 'assigned'],
  in_progress: ['completed', 'failed', 'no_show'],
  completed:   [],
  failed:      [],
  no_show:     [],
};

export interface CompleteTaskDto {
  vin: string;
  device_serial: string;
  health_check_passed: boolean;
  health_check_data?: Record<string, unknown>;
  completion_notes?: string;
  photo_urls?: string[];
  gps_lat?: number;
  gps_lng?: number;
  completed_at: string;
  technician_id?: string;
}

export interface NoShowDto {
  reason: string;
  reason_details?: string;
}

@Injectable()
export class TasksService {
  constructor(private readonly db: DatabaseService) {}

  // ── Auto-generate tasks from vehicle device requirements ──────────────────

  async generateTasksForProject(projectId: string, scope: RequestScope): Promise<{ created: number }> {
    const project = await this.db.queryOne(
      `SELECT id, status FROM projects WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [projectId, scope.tenantId],
    );
    if (!project) throw new NotFoundException('Project not found');
    if (!['active', 'in_progress'].includes(project.status)) {
      throw new BadRequestException(`Cannot generate tasks for project with status '${project.status}'`);
    }

    // Get all vehicle device requirements for this project
    const requirements = await this.db.query<{
      vehicle_id: string; device_type_code: string;
      quantity: number; is_replacement: boolean;
      existing_serial: string | null; id: string;
    }>(
      `SELECT vdr.* FROM vehicle_device_requirements vdr
       JOIN vehicles v ON v.id = vdr.vehicle_id
       WHERE vdr.project_id = $1 AND vdr.tenant_id = $2
         AND v.deleted_at IS NULL`,
      [projectId, scope.tenantId],
    );

    let created = 0;

    for (const req of requirements) {
      // Check if tasks already exist for this requirement
      const existingCount = await this.db.queryOne<{ count: string }>(
        `SELECT COUNT(*) AS count FROM tasks WHERE requirement_id = $1 AND deleted_at IS NULL`,
        [req.id],
      );
      if (parseInt(existingCount?.count ?? '0') > 0) continue;

      // Replacement: UNINSTALL + INSTALL
      if (req.is_replacement) {
        await this.db.execute(
          `INSERT INTO tasks (id, tenant_id, project_id, vehicle_id, type, device_type_code, requirement_id, sequence_order)
           VALUES ($1,$2,$3,$4,'uninstall',$5,$6,1)`,
          [randomUUID(), scope.tenantId, projectId, req.vehicle_id, req.device_type_code, req.id],
        );
        created++;
      }

      // Always create INSTALL task(s) based on quantity
      for (let q = 0; q < req.quantity; q++) {
        await this.db.execute(
          `INSERT INTO tasks (id, tenant_id, project_id, vehicle_id, type, device_type_code, requirement_id, sequence_order)
           VALUES ($1,$2,$3,$4,'install',$5,$6,$7)`,
          [randomUUID(), scope.tenantId, projectId, req.vehicle_id, req.device_type_code, req.id, req.is_replacement ? 2 + q : 1 + q],
        );
        created++;
      }
    }

    // Update project task count
    await this.db.execute(
      `UPDATE projects SET
         total_tasks = (SELECT COUNT(*) FROM tasks WHERE project_id = $1 AND deleted_at IS NULL),
         status = CASE WHEN status = 'active' THEN 'in_progress' ELSE status END
       WHERE id = $1`,
      [projectId],
    );

    return { created };
  }

  // ── Task list ─────────────────────────────────────────────────────────────

  async findAll(projectId: string, scope: RequestScope, filters: {
    status?: string; vendor_id?: string; technician_id?: string; type?: string;
  } = {}) {
    const conditions = ['t.project_id = $1', 't.tenant_id = $2', 't.deleted_at IS NULL'];
    const params: unknown[] = [projectId, scope.tenantId];
    let idx = 3;

    // Vendor scope: vendor users only see their assigned tasks
    if (scope.vendorId) {
      conditions.push(`t.vendor_id = $${idx++}`);
      params.push(scope.vendorId);
    } else if (filters.vendor_id) {
      conditions.push(`t.vendor_id = $${idx++}`);
      params.push(filters.vendor_id);
    }
    if (filters.status) { conditions.push(`t.status = $${idx++}`); params.push(filters.status); }
    if (filters.type)   { conditions.push(`t.type = $${idx++}`);   params.push(filters.type); }
    if (filters.technician_id) { conditions.push(`t.technician_id = $${idx++}`); params.push(filters.technician_id); }

    return this.db.query(
      `SELECT t.*,
              v.vin, v.make, v.model, v.location_name,
              vnd.name AS vendor_name,
              tech.full_name AS technician_name
       FROM tasks t
       JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN vendors vnd ON vnd.id = t.vendor_id
       LEFT JOIN technicians tech ON tech.id = t.technician_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY t.scheduled_date ASC NULLS LAST, v.vin ASC`,
      params,
    );
  }

  async findOne(id: string, scope: RequestScope) {
    const task = await this.db.queryOne(
      `SELECT t.*, v.vin, v.make, v.model, v.location_name, v.location_address,
              vnd.name AS vendor_name, tech.full_name AS technician_name
       FROM tasks t
       JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN vendors vnd ON vnd.id = t.vendor_id
       LEFT JOIN technicians tech ON tech.id = t.technician_id
       WHERE t.id = $1 AND t.tenant_id = $2 AND t.deleted_at IS NULL`,
      [id, scope.tenantId],
    );
    if (!task) throw new NotFoundException('Task not found');
    if (scope.vendorId && task.vendor_id !== scope.vendorId) {
      throw new ForbiddenException('Access denied to this task');
    }
    return task;
  }

  // ── Assignment ────────────────────────────────────────────────────────────

  async assignVendor(id: string, vendorId: string, scope: RequestScope) {
    const task = await this.findOne(id, scope);
    this.assertTransition(task.status, 'assigned');

    await this.db.execute(
      `UPDATE tasks SET vendor_id = $1, status = 'assigned' WHERE id = $2 AND tenant_id = $3`,
      [vendorId, id, scope.tenantId],
    );
    return this.findOne(id, scope);
  }

  async schedule(id: string, dto: {
    scheduled_date: string; scheduled_time?: string; technician_id?: string;
  }, scope: RequestScope) {
    const task = await this.findOne(id, scope);
    this.assertTransition(task.status, 'scheduled');

    // Vendor scope: can only schedule their own tasks
    if (scope.vendorId && task.vendor_id !== scope.vendorId) {
      throw new ForbiddenException('Can only schedule your own vendor tasks');
    }

    await this.db.execute(
      `UPDATE tasks SET status = 'scheduled', scheduled_date = $1, scheduled_time = $2, technician_id = $3
       WHERE id = $4 AND tenant_id = $5`,
      [dto.scheduled_date, dto.scheduled_time ?? null, dto.technician_id ?? null, id, scope.tenantId],
    );

    // Update vehicle status
    await this.updateVehicleStatus(task.vehicle_id);
    return this.findOne(id, scope);
  }

  // ── Completion (the critical path) ────────────────────────────────────────

  async complete(id: string, dto: CompleteTaskDto, scope: RequestScope, submittedByUserId: string) {
    const task = await this.findOne(id, scope);

    // 1. Valid state transition
    if (task.status !== 'in_progress') {
      throw new BadRequestException(
        `Task must be 'in_progress' to complete. Current status: '${task.status}'. ` +
        `Set status to 'in_progress' first.`,
      );
    }

    // 2. VIN match
    if (task.vin.toUpperCase() !== dto.vin.toUpperCase()) {
      await this.writeFailedCompletion(task, dto, 'VIN mismatch', submittedByUserId);
      throw new BadRequestException(`VIN mismatch. Expected: ${task.vin}, Got: ${dto.vin}`);
    }

    // 3. Device serial exists in project pool
    const poolDevice = await this.db.queryOne<{
      id: string; device_type_code: string; status: string; project_id: string;
    }>(
      `SELECT id, device_type_code, status, project_id FROM project_device_pool WHERE device_serial = $1`,
      [dto.device_serial],
    );

    if (!poolDevice) {
      await this.writeFailedCompletion(task, dto, 'Device serial not found in pool', submittedByUserId);
      throw new BadRequestException(`Device serial '${dto.device_serial}' not found in any project device pool`);
    }

    // 4. Device belongs to this project
    if (poolDevice.project_id !== task.project_id) {
      await this.writeFailedCompletion(task, dto, 'Device belongs to a different project', submittedByUserId);
      throw new BadRequestException(`Device serial '${dto.device_serial}' belongs to a different project`);
    }

    // 5. Device type matches task
    if (poolDevice.device_type_code !== task.device_type_code) {
      await this.writeFailedCompletion(task, dto, `Device type mismatch: expected ${task.device_type_code}`, submittedByUserId);
      throw new BadRequestException(
        `Device type mismatch. Task requires '${task.device_type_code}', device is '${poolDevice.device_type_code}'`,
      );
    }

    // 6. Device not already installed
    if (poolDevice.status !== 'available') {
      await this.writeFailedCompletion(task, dto, `Device already ${poolDevice.status}`, submittedByUserId);
      throw new BadRequestException(`Device '${dto.device_serial}' is already ${poolDevice.status}`);
    }

    // 7. Health check passed
    if (!dto.health_check_passed) {
      await this.writeFailedCompletion(task, dto, 'Health check failed', submittedByUserId);
      throw new BadRequestException('Health check must pass to complete installation');
    }

    // ── All validations passed — record completion ─────────────────────────

    await this.db.transaction(async (client) => {
      // Mark task completed
      await client.query(
        `UPDATE tasks SET status = 'completed', device_serial = $1, completed_at = $2
         WHERE id = $3`,
        [dto.device_serial, dto.completed_at, id],
      );

      // Write completion record
      await client.query(
        `INSERT INTO installation_completions
           (id, tenant_id, task_id, project_id, vehicle_id,
            vin_confirmed, device_serial, device_type_code,
            health_check_passed, health_check_data, photo_urls,
            gps_lat, gps_lng, completion_notes, technician_id,
            submitted_by_user_id, outcome, completed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'pass',$17)`,
        [
          randomUUID(), scope.tenantId, id, task.project_id, task.vehicle_id,
          dto.vin, dto.device_serial, task.device_type_code,
          true, JSON.stringify(dto.health_check_data ?? {}),
          dto.photo_urls ?? [], dto.gps_lat ?? null, dto.gps_lng ?? null,
          dto.completion_notes ?? null, dto.technician_id ?? null,
          submittedByUserId, dto.completed_at,
        ],
      );

      // Link device to vehicle
      await client.query(
        `INSERT INTO vehicle_installed_devices
           (id, tenant_id, vehicle_id, device_serial, device_type_code, project_id, install_task_id, installed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          randomUUID(), scope.tenantId, task.vehicle_id,
          dto.device_serial, task.device_type_code, task.project_id, id, dto.completed_at,
        ],
      );

      // Update pool device status
      await client.query(
        `UPDATE project_device_pool SET status = 'installed', vehicle_id = $1, task_id = $2 WHERE id = $3`,
        [task.vehicle_id, id, poolDevice.id],
      );
    });

    // Update vehicle and project completion stats
    await this.updateVehicleStatus(task.vehicle_id);
    await this.updateProjectCompletion(task.project_id);

    return this.findOne(id, scope);
  }

  // ── No-show ───────────────────────────────────────────────────────────────

  async markNoShow(id: string, dto: NoShowDto, scope: RequestScope, reportedBy: string) {
    const task = await this.findOne(id, scope);

    if (!['assigned', 'scheduled', 'in_progress'].includes(task.status)) {
      throw new BadRequestException(`Cannot mark no-show on task with status '${task.status}'`);
    }

    if (scope.vendorId && task.vendor_id !== scope.vendorId) {
      throw new ForbiddenException('Can only mark no-show on your own vendor tasks');
    }

    if (!task.vendor_id) throw new BadRequestException('Task must have an assigned vendor');

    // Get vendor pricing snapshot
    const pricing = await this.db.queryOne<{ no_show_cost_cents: number; currency: string }>(
      `SELECT no_show_cost_cents, currency FROM vendor_pricing
       WHERE vendor_id = $1 AND effective_to IS NULL
       ORDER BY effective_from DESC LIMIT 1`,
      [task.vendor_id],
    );

    await this.db.transaction(async (client) => {
      await client.query(
        `UPDATE tasks SET status = 'no_show' WHERE id = $1`,
        [id],
      );
      await client.query(
        `INSERT INTO no_shows (id, tenant_id, task_id, project_id, vendor_id, reason, reason_details, cost_cents, currency, reported_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          randomUUID(), scope.tenantId, id, task.project_id, task.vendor_id,
          dto.reason, dto.reason_details ?? null,
          pricing?.no_show_cost_cents ?? 0,
          pricing?.currency ?? 'USD',
          reportedBy,
        ],
      );
    });

    await this.updateProjectCompletion(task.project_id);
    return this.findOne(id, scope);
  }

  async updateStatus(id: string, newStatus: TaskStatus, scope: RequestScope) {
    const task = await this.findOne(id, scope);
    this.assertTransition(task.status, newStatus);
    await this.db.execute(
      `UPDATE tasks SET status = $1 WHERE id = $2 AND tenant_id = $3`,
      [newStatus, id, scope.tenantId],
    );
    await this.updateVehicleStatus(task.vehicle_id);
    return this.findOne(id, scope);
  }

  // ── CSV export for vendors ─────────────────────────────────────────────────

  async exportCsv(projectId: string, scope: RequestScope): Promise<string> {
    const tasks = await this.findAll(projectId, scope);
    const { stringify } = await import('csv-stringify/sync');
    return stringify(tasks.map(t => ({
      task_id: t.id, type: t.type, status: t.status,
      vin: t.vin, make: t.make, model: t.model,
      device_type: t.device_type_code, device_serial: t.device_serial ?? '',
      location: t.location_name, scheduled_date: t.scheduled_date ?? '',
      technician: t.technician_name ?? '',
    })), { header: true });
  }

  // ── Upload vendor schedule (CSV) ──────────────────────────────────────────

  async uploadSchedule(projectId: string, fileBuffer: Buffer, scope: RequestScope): Promise<{ updated: number; errors: any[] }> {
    const { parse } = await import('csv-parse/sync');
    const rows = parse(fileBuffer.toString('utf-8'), { columns: true, skip_empty_lines: true, trim: true }) as any[];

    let updated = 0;
    const errors: any[] = [];

    for (const row of rows) {
      if (!row.task_id || !row.scheduled_date) {
        errors.push({ task_id: row.task_id, error: 'task_id and scheduled_date are required' });
        continue;
      }
      try {
        await this.schedule(row.task_id, {
          scheduled_date: row.scheduled_date,
          scheduled_time: row.scheduled_time,
          technician_id: row.technician_id,
        }, scope);
        updated++;
      } catch (e) {
        errors.push({ task_id: row.task_id, error: (e as Error).message });
      }
    }
    return { updated, errors };
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private assertTransition(current: string, target: TaskStatus) {
    const allowed = VALID_TASK_TRANSITIONS[current as TaskStatus] ?? [];
    if (!allowed.includes(target)) {
      throw new BadRequestException(
        `Invalid task transition: '${current}' → '${target}'. Allowed: ${allowed.join(', ') || 'none'}`,
      );
    }
  }

  private async updateVehicleStatus(vehicleId: string) {
    await this.db.execute(
      `UPDATE vehicles SET status = CASE
         WHEN NOT EXISTS (SELECT 1 FROM tasks WHERE vehicle_id = $1 AND deleted_at IS NULL) THEN 'pending'
         WHEN EXISTS (SELECT 1 FROM tasks WHERE vehicle_id = $1 AND status IN ('pending','assigned','scheduled','in_progress') AND deleted_at IS NULL) THEN
           CASE WHEN EXISTS (SELECT 1 FROM tasks WHERE vehicle_id = $1 AND status = 'in_progress') THEN 'in_progress'
                WHEN EXISTS (SELECT 1 FROM tasks WHERE vehicle_id = $1 AND status = 'scheduled')   THEN 'scheduled'
                ELSE 'pending' END
         WHEN EXISTS (SELECT 1 FROM tasks WHERE vehicle_id = $1 AND status = 'completed' AND deleted_at IS NULL)
          AND EXISTS (SELECT 1 FROM tasks WHERE vehicle_id = $1 AND status IN ('failed','no_show') AND deleted_at IS NULL) THEN 'partially_completed'
         WHEN NOT EXISTS (SELECT 1 FROM tasks WHERE vehicle_id = $1 AND status NOT IN ('completed','failed','no_show') AND deleted_at IS NULL) THEN 'completed'
         ELSE 'pending'
       END
       WHERE id = $1`,
      [vehicleId],
    );
  }

  private async updateProjectCompletion(projectId: string) {
    await this.db.execute(
      `UPDATE projects SET
         total_tasks      = (SELECT COUNT(*)  FROM tasks WHERE project_id = $1 AND deleted_at IS NULL),
         completed_tasks  = (SELECT COUNT(*)  FROM tasks WHERE project_id = $1 AND status IN ('completed','failed','no_show') AND deleted_at IS NULL),
         completion_pct   = ROUND(
           CASE WHEN (SELECT COUNT(*) FROM tasks WHERE project_id = $1 AND deleted_at IS NULL) = 0 THEN 0
                ELSE (SELECT COUNT(*) FROM tasks WHERE project_id = $1 AND status IN ('completed','failed','no_show') AND deleted_at IS NULL)::numeric
                   / (SELECT COUNT(*) FROM tasks WHERE project_id = $1 AND deleted_at IS NULL)::numeric * 100
           END, 2),
         status = CASE
           WHEN (SELECT COUNT(*) FROM tasks WHERE project_id = $1 AND deleted_at IS NULL) > 0
            AND NOT EXISTS (SELECT 1 FROM tasks WHERE project_id = $1 AND status NOT IN ('completed','failed','no_show') AND deleted_at IS NULL)
           THEN 'completed'
           ELSE status
         END,
         completed_at = CASE
           WHEN status != 'completed'
            AND (SELECT COUNT(*) FROM tasks WHERE project_id = $1 AND deleted_at IS NULL) > 0
            AND NOT EXISTS (SELECT 1 FROM tasks WHERE project_id = $1 AND status NOT IN ('completed','failed','no_show') AND deleted_at IS NULL)
           THEN NOW()
           ELSE completed_at
         END
       WHERE id = $1`,
      [projectId],
    );
  }

  private async writeFailedCompletion(task: any, dto: CompleteTaskDto, reason: string, submittedByUserId: string) {
    try {
      await this.db.execute(
        `INSERT INTO installation_completions
           (id, tenant_id, task_id, project_id, vehicle_id, vin_confirmed, device_serial,
            device_type_code, health_check_passed, health_check_data, outcome, failure_reason,
            submitted_by_user_id, completed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'fail',$11,$12,$13)`,
        [
          randomUUID(), task.tenant_id, task.id, task.project_id, task.vehicle_id,
          dto.vin, dto.device_serial, task.device_type_code,
          dto.health_check_passed, JSON.stringify(dto.health_check_data ?? {}),
          reason, submittedByUserId, dto.completed_at,
        ],
      );
    } catch { /* never fail the main error */ }
  }
}
