import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RequestScope } from '../auth/guards/tenant.guard';
import { EventsService } from '../events/events.service';
import { randomUUID } from 'crypto';

export interface FleetVehicle {
  vin: string;
  make?: string; model?: string; year?: number;
  license_plate?: string; color?: string;
  location_name?: string; location_address?: string;
  fleet_external_id?: string;
}

/**
 * Stub Fleet App integration.
 *
 * Real implementation would call the Fleet App REST API. For now we:
 *   1. Persist a fleet_sync_log entry (audit trail).
 *   2. Use whatever in-memory list of synthetic vehicles a caller passes in
 *      (or return an empty list when querying).
 *
 * This module exists so the customer portal "Link from My Fleet" UI can wire
 * to a real endpoint; switching the stub to a live HTTP call is a small change.
 */
@Injectable()
export class FleetAppService {
  private readonly logger = new Logger(FleetAppService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
  ) {}

  /**
   * Pull the customer's Fleet App vehicle list. Stub returns whatever we
   * have already pulled before; otherwise empty list.
   */
  async listFleetVehicles(scope: RequestScope, customerId: string): Promise<FleetVehicle[]> {
    if (scope.customerId && scope.customerId !== customerId) return [];
    const rows = await this.db.query<{ payload: FleetVehicle }>(
      `SELECT payload
         FROM fleet_sync_log
        WHERE tenant_id = $1 AND customer_id = $2
          AND direction = 'inbound' AND operation = 'fleet_pull'
     ORDER BY synced_at DESC LIMIT 1`,
      [scope.tenantId, customerId],
    );
    return rows.flatMap((r) =>
      Array.isArray((r.payload as any).vehicles) ? (r.payload as any).vehicles : []);
  }

  /**
   * Mock pull — caller supplies a list (e.g. from a CSV upload or test fixture).
   * In production this would call the Fleet App REST API.
   */
  async syncPull(
    scope: RequestScope, customerId: string,
    vehicles: FleetVehicle[],
  ): Promise<{ synced: number }> {
    if (scope.customerId && scope.customerId !== customerId)
      throw new NotFoundException('Customer not in scope');

    await this.db.execute(
      `INSERT INTO fleet_sync_log
         (id, tenant_id, customer_id, direction, operation, payload, status)
       VALUES ($1,$2,$3,'inbound','fleet_pull',$4,'success')`,
      [randomUUID(), scope.tenantId, customerId, JSON.stringify({ vehicles })],
    );
    this.logger.log(`Fleet pull recorded: ${vehicles.length} vehicles for customer ${customerId}`);
    return { synced: vehicles.length };
  }

  /**
   * Link selected fleet vehicles into a project. Inserts vehicle rows tagged
   * with `fleet_external_id` so subsequent installs can resolve back.
   */
  async linkToProject(
    projectId: string, vins: string[],
    scope: RequestScope, actor: string,
  ): Promise<{ linked: number; skipped: number }> {
    const project = await this.db.queryOne<{ id: string; customer_id: string; tenant_id: string }>(
      `SELECT id, customer_id, tenant_id FROM projects
        WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [projectId, scope.tenantId],
    );
    if (!project) throw new NotFoundException('Project not found');

    if (scope.customerId && scope.customerId !== project.customer_id)
      throw new NotFoundException('Project not found');

    const fleet = await this.listFleetVehicles(scope, project.customer_id);
    const map = new Map(fleet.map((v) => [v.vin, v]));

    let linked = 0, skipped = 0;
    for (const vin of vins) {
      const v = map.get(vin);
      if (!v) { skipped++; continue; }
      try {
        await this.db.execute(
          `INSERT INTO vehicles
             (id, tenant_id, project_id, customer_id, vin, make, model, year,
              color, license_plate, location_name, location_address,
              status, original_row)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'pending',$13)
           ON CONFLICT (vin) DO NOTHING`,
          [
            randomUUID(), scope.tenantId, projectId, project.customer_id,
            vin, v.make ?? null, v.model ?? null, v.year ?? null,
            v.color ?? null, v.license_plate ?? null,
            v.location_name ?? null, v.location_address ?? null,
            JSON.stringify({ source: 'fleet_app', fleet_external_id: v.fleet_external_id }),
          ],
        );
        linked++;
      } catch {
        skipped++;
      }
    }

    await this.db.execute(
      `INSERT INTO fleet_sync_log
         (id, tenant_id, customer_id, direction, operation, payload, status)
       VALUES ($1,$2,$3,'outbound','link_to_project',$4,'success')`,
      [randomUUID(), scope.tenantId, project.customer_id,
       JSON.stringify({ project_id: projectId, vins, linked, skipped })],
    );

    await this.events.emit({
      type: 'aim.fleet.linked.v1',
      aggregateType: 'project', aggregateId: projectId,
      tenantId: scope.tenantId, producedBy: actor,
      payload: { linked, skipped },
    });
    return { linked, skipped };
  }

  async listSyncLog(scope: RequestScope, customerId: string) {
    return this.db.query(
      `SELECT id, direction, operation, status, error_message, synced_at
         FROM fleet_sync_log
        WHERE tenant_id = $1 AND customer_id = $2
     ORDER BY synced_at DESC LIMIT 100`,
      [scope.tenantId, customerId],
    );
  }
}
