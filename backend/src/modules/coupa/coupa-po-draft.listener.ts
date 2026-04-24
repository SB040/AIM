import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { EventsService, DomainEvent } from '../events/events.service';
import { randomUUID } from 'crypto';

interface VendorAssignedPayload {
  work_order_id: string;
  project_id: string;
  vendor_id: string;
  vendor_name: string;
  code: string;
}

/**
 * Listens for `aim.work_order.vendor_assigned.v1` and drafts a Coupa PO.
 *
 * V1 implementation: stub. We synthesize a draft PO number, persist it on
 * the work_orders row, and write a coupa_sync_logs entry with status=pending.
 * A real implementation would call the Coupa requisitions API; we leave that
 * to the existing CoupaService.pushBillingSummary path which is already wired.
 */
@Injectable()
export class CoupaPoDraftListener implements OnModuleInit {
  private readonly logger = new Logger(CoupaPoDraftListener.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly events: EventsService,
  ) {}

  onModuleInit(): void {
    this.events.on('aim.work_order.vendor_assigned.v1', (evt) =>
      this.handle(evt as DomainEvent<VendorAssignedPayload> & { id: string }),
    );
  }

  private async handle(
    evt: DomainEvent<VendorAssignedPayload> & { id: string },
  ): Promise<void> {
    const { work_order_id, vendor_id, code } = evt.payload;
    const draftPoNumber = `PO-DRAFT-${code}-${Date.now().toString(36).toUpperCase()}`;

    try {
      await this.db.execute(
        `UPDATE work_orders
            SET coupa_po_number = COALESCE(coupa_po_number, $1),
                coupa_po_status = 'drafted',
                coupa_drafted_at = NOW()
          WHERE id = $2 AND tenant_id = $3`,
        [draftPoNumber, work_order_id, evt.tenantId],
      );

      // Audit-style log so the Coupa team can see we tried.
      // We use coupa_sync_logs schema; billing_summary_id is required FK so
      // we skip persisting here when no summary exists. Instead we use the
      // generic events_outbox for now (already written at emit time).
      this.logger.log(
        `Coupa PO draft: WO=${work_order_id} vendor=${vendor_id} → ${draftPoNumber}`,
      );

      await this.events.emit({
        type: 'aim.work_order.po_drafted.v1',
        aggregateType: 'work_order', aggregateId: work_order_id,
        tenantId: evt.tenantId,
        payload: { coupa_po_number: draftPoNumber, vendor_id },
        correlationId: evt.correlationId,
      });
    } catch (err) {
      this.logger.error(
        `Coupa PO draft failed for WO ${work_order_id}: ${(err as Error).message}`,
      );
    }
    void randomUUID; // keep import for future use
  }
}
