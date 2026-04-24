import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EventEmitter } from 'events';
import { DatabaseService } from '../../database/database.service';
import { randomUUID } from 'crypto';

export interface DomainEvent<T = unknown> {
  type: string;            // 'aim.project.cancelled.v1'
  aggregateType: string;   // 'project' | 'work_order' | 'no_show' | ...
  aggregateId?: string;
  tenantId: string;
  payload: T;
  correlationId?: string;
  producedBy?: string;
}

export type EventHandler = (event: DomainEvent & { id: string }) => Promise<void> | void;

/**
 * In-process event bus backed by an outbox table.
 *
 * Every emit:
 *   1. Writes to events_outbox (durable record)
 *   2. Fires the in-process EventEmitter for synchronous subscribers
 *   3. Marks the row delivered when the handler chain completes
 *
 * Other modules call `bus.on('aim.project.cancelled.v1', handler)`
 * during their own onModuleInit lifecycle.
 */
@Injectable()
export class EventsService implements OnModuleInit {
  private readonly logger = new Logger(EventsService.name);
  private readonly bus = new EventEmitter();

  constructor(private readonly db: DatabaseService) {}

  onModuleInit(): void {
    this.bus.setMaxListeners(100);
  }

  on(eventType: string, handler: EventHandler): void {
    this.bus.on(eventType, (evt) => {
      Promise.resolve(handler(evt)).catch((err: Error) => {
        this.logger.error(
          `Subscriber for ${eventType} threw: ${err.message}`,
          err.stack,
        );
      });
    });
  }

  async emit<T>(event: DomainEvent<T>): Promise<string> {
    const id = randomUUID();
    try {
      await this.db.execute(
        `INSERT INTO events_outbox
           (id, tenant_id, event_type, aggregate_type, aggregate_id,
            payload, correlation_id, produced_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          id, event.tenantId, event.type, event.aggregateType,
          event.aggregateId ?? null, JSON.stringify(event.payload),
          event.correlationId ?? null, event.producedBy ?? null,
        ],
      );
    } catch (err) {
      this.logger.error(`Outbox write failed for ${event.type}: ${(err as Error).message}`);
    }

    try {
      this.bus.emit(event.type, { ...event, id });
      await this.db.execute(
        `UPDATE events_outbox SET delivered_at = NOW(),
            delivery_attempts = delivery_attempts + 1
         WHERE id = $1`, [id],
      );
    } catch (err) {
      const msg = (err as Error).message;
      this.logger.warn(`Subscriber error for ${event.type}: ${msg}`);
      await this.db.execute(
        `UPDATE events_outbox SET delivery_attempts = delivery_attempts + 1,
            last_error = $2
         WHERE id = $1`, [id, msg],
      );
    }

    return id;
  }

  async drainPending(limit = 100): Promise<number> {
    const rows = await this.db.query<{
      id: string; tenant_id: string; event_type: string;
      aggregate_type: string; aggregate_id: string | null;
      payload: unknown; correlation_id: string | null;
    }>(
      `SELECT id, tenant_id, event_type, aggregate_type, aggregate_id,
              payload, correlation_id
       FROM events_outbox
       WHERE delivered_at IS NULL AND delivery_attempts < 5
       ORDER BY produced_at ASC LIMIT $1`,
      [limit],
    );

    for (const r of rows) {
      try {
        this.bus.emit(r.event_type, {
          id: r.id, type: r.event_type,
          aggregateType: r.aggregate_type, aggregateId: r.aggregate_id ?? undefined,
          tenantId: r.tenant_id, payload: r.payload,
          correlationId: r.correlation_id ?? undefined,
        });
        await this.db.execute(
          `UPDATE events_outbox SET delivered_at = NOW(),
              delivery_attempts = delivery_attempts + 1
           WHERE id = $1`, [r.id],
        );
      } catch (err) {
        await this.db.execute(
          `UPDATE events_outbox SET delivery_attempts = delivery_attempts + 1,
              last_error = $2
           WHERE id = $1`, [r.id, (err as Error).message],
        );
      }
    }
    return rows.length;
  }
}
