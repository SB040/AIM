import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { Pool, PoolClient, PoolConfig } from 'pg';
import { Kysely, PostgresDialect } from 'kysely';
import { AppConfigService } from '../config/config.service';
import { Database } from './kysely.types';

/**
 * DatabaseService exposes two query interfaces:
 *
 * 1. this.kysely   — Kysely query builder for standard operational queries.
 *                    Type-safe, compiles 1:1 to readable SQL.
 *
 * 2. this.query()  — Raw pg queries for financial aggregations, audit reads,
 *                    and any query requiring explicit SQL control.
 *
 * Rule: financial, audit, and aggregation queries MUST use raw SQL methods.
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: Pool;

  public kysely: Kysely<Database>;

  constructor(private readonly config: AppConfigService) {}

  async onModuleInit(): Promise<void> {
    const dbConfig = this.config.database;

    const poolConfig: PoolConfig = {
      connectionString: dbConfig.url,
      min: dbConfig.poolMin,
      max: dbConfig.poolMax,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ssl: this.config.isProduction ? { rejectUnauthorized: true } : false,
    };

    this.pool = new Pool(poolConfig);

    // Pool-level error handler — prevents unhandled rejection crashes
    this.pool.on('error', (err: Error) => {
      this.logger.error(`Idle database client error: ${err.message}`, err.stack);
    });

    // Validate connectivity on startup (skipped in development — avoids blocking boot without a local DB)
    if (this.config.isProduction) {
      try {
        const client = await this.pool.connect();
        await client.query('SELECT 1');
        client.release();
        this.logger.log(
          `Database pool ready (min=${dbConfig.poolMin}, max=${dbConfig.poolMax})`,
        );
      } catch (err) {
        this.logger.error('Cannot connect to database. Shutting down.', (err as Error).stack);
        throw err;
      }
    } else {
      this.logger.log('Database pool initialized (connectivity check skipped in dev mode)');
    }

    // Kysely instance — shares the same pg pool
    this.kysely = new Kysely<Database>({
      dialect: new PostgresDialect({ pool: this.pool }),
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.kysely.destroy();
    await this.pool.end();
    this.logger.log('Database pool closed gracefully');
  }

  // ─── Raw SQL — use for financial, audit, and aggregation queries ──────────

  /**
   * Execute a raw SQL query returning typed rows.
   * Use this for financial aggregations, audit log reads,
   * and any query that must be written as explicit SQL.
   */
  async query<T = Record<string, any>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    const result = await this.pool.query(sql, params);
    return result.rows as T[];
  }

  /**
   * Execute a raw SQL query returning a single row or null.
   */
  async queryOne<T = Record<string, any>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T | null> {
    const result = await this.pool.query(sql, params);
    return (result.rows[0] ?? null) as T | null;
  }

  /**
   * Execute a raw SQL mutation returning affected row count.
   */
  async execute(sql: string, params: unknown[] = []): Promise<number> {
    const result = await this.pool.query(sql, params);
    return result.rowCount ?? 0;
  }

  /**
   * Run multiple statements in a single transaction.
   * Rolls back automatically on any error.
   */
  async transaction<T>(
    fn: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // ─── Health ───────────────────────────────────────────────────────────────

  async isHealthy(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  get poolStats() {
    return {
      total: this.pool.totalCount,
      idle: this.pool.idleCount,
      waiting: this.pool.waitingCount,
    };
  }
}
