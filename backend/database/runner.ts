/**
 * Database migration runner.
 *
 * Usage:
 *   DATABASE_URL=... npm run migrate      (shell exports)
 *   op run --env-file=scripts/op.env.tpl -- npm run migrate   (1Password CLI)
 *   source scripts/dev-env.sh && npm run migrate              (dev bootstrap)
 *
 * Behavior:
 *   1. Connects to PostgreSQL using DATABASE_URL from process.env
 *   2. Creates schema_migrations table if it doesn't exist
 *   3. Reads all *.sql files from ./database/migrations/ in sorted order
 *   4. Applies any migration not yet recorded in schema_migrations
 *   5. Each migration runs inside a transaction — rolls back on failure
 *   6. Stores filename + SHA-256 checksum of each applied migration
 *
 * Secrets:
 *   This script reads secrets from process.env ONLY. It does not load any
 *   .env file. See SECRETS.md for the supported injection methods.
 *
 * Rules:
 *   - Migration filenames must be zero-padded and sortable: 0001_name.sql
 *   - Never modify an already-applied migration file (checksum will differ)
 *   - Never delete a migration file that has been applied to any environment
 */

import { readdir, readFile } from 'fs/promises';
import { join } from 'path';
import { createHash } from 'crypto';
import { Pool, PoolClient } from 'pg';

const MIGRATIONS_DIR = join(__dirname, 'migrations');

// ─── Helpers ─────────────────────────────────────────────────────────────────

function createPool(): Pool {
  const url = process.env['DATABASE_URL'];
  if (!url) {
    throw new Error('DATABASE_URL environment variable is not set.');
  }
  return new Pool({
    connectionString: url,
    ssl: process.env['NODE_ENV'] === 'production'
      ? { rejectUnauthorized: true }
      : false,
  });
}

async function ensureMigrationsTable(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id          SERIAL PRIMARY KEY,
      filename    VARCHAR(255) NOT NULL UNIQUE,
      applied_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
      checksum    VARCHAR(64)  NOT NULL
    )
  `);
}

async function getAppliedMigrations(
  client: PoolClient,
): Promise<Map<string, string>> {
  const result = await client.query<{ filename: string; checksum: string }>(
    'SELECT filename, checksum FROM schema_migrations ORDER BY id ASC',
  );
  return new Map(result.rows.map((r) => [r.filename, r.checksum]));
}

function computeChecksum(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

async function getMigrationFiles(): Promise<string[]> {
  let files: string[];
  try {
    files = await readdir(MIGRATIONS_DIR);
  } catch {
    console.log(`No migrations directory found at ${MIGRATIONS_DIR}. Skipping.`);
    return [];
  }
  return files.filter((f) => f.endsWith('.sql')).sort();
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function runMigrations(): Promise<void> {
  const pool = createPool();

  // Validate connectivity before proceeding
  try {
    await pool.query('SELECT 1');
  } catch (err) {
    console.error(`Cannot connect to database: ${(err as Error).message}`);
    await pool.end();
    process.exit(1);
  }

  const client = await pool.connect();

  try {
    await ensureMigrationsTable(client);
    const applied = await getAppliedMigrations(client);
    const files = await getMigrationFiles();

    if (files.length === 0) {
      console.log('No migration files found.');
      return;
    }

    // Integrity check — applied migrations must not have been modified
    for (const [filename, storedChecksum] of applied) {
      if (!files.includes(filename)) {
        console.warn(
          `WARNING: Applied migration "${filename}" is missing from the migrations directory.`,
        );
        continue;
      }
      const content = await readFile(join(MIGRATIONS_DIR, filename), 'utf-8');
      const currentChecksum = computeChecksum(content);
      if (currentChecksum !== storedChecksum) {
        console.error(
          `FATAL: Migration "${filename}" has been modified after being applied.\n` +
            `Stored checksum:  ${storedChecksum}\n` +
            `Current checksum: ${currentChecksum}\n` +
            `Never modify applied migrations. Create a new migration instead.`,
        );
        process.exit(1);
      }
    }

    const pending = files.filter((f) => !applied.has(f));

    if (pending.length === 0) {
      console.log(`All ${files.length} migration(s) already applied. Nothing to do.`);
      return;
    }

    console.log(
      `${applied.size} migration(s) already applied. Running ${pending.length} pending...`,
    );

    for (const filename of pending) {
      const filepath = join(MIGRATIONS_DIR, filename);
      const content = await readFile(filepath, 'utf-8');
      const checksum = computeChecksum(content);

      try {
        await client.query('BEGIN');
        await client.query(content);
        await client.query(
          'INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)',
          [filename, checksum],
        );
        await client.query('COMMIT');
        console.log(`  ✓ ${filename}`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`  ✗ ${filename}: ${(err as Error).message}`);
        throw err;
      }
    }

    console.log(`\nMigrations complete. ${pending.length} applied.`);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((err: Error) => {
  console.error(`\nMigration runner failed: ${err.message}`);
  process.exit(1);
});
