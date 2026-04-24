/**
 * Kysely database type map.
 *
 * Each interface in this file corresponds to a database table.
 * These types are populated in Phase 2 after all migrations are written.
 *
 * Convention:
 *   - Table names are snake_case (matching DB)
 *   - Column types use TypeScript primitives or ColumnType<> for generated columns
 *   - Use Generated<T> for columns set by DB (id, created_at, updated_at)
 *   - Use Selectable<T>, Insertable<T>, Updateable<T> in service files
 */

import type { Generated, ColumnType } from 'kysely';

// ─── Shared column types ─────────────────────────────────────────────────────

export type Timestamp = ColumnType<Date, string | Date, string | Date>;
export type GeneratedAlways<T> = ColumnType<T, never, never>;

// ─── Table interfaces (populated Phase 2) ────────────────────────────────────

export interface Schemamigrations {
  id: Generated<number>;
  filename: string;
  applied_at: Generated<Date>;
  checksum: string;
}

// Phase 2 will add:
// TenantsTable, UsersTable, RolesTable, PermissionsTable,
// RolePermissionsTable, UserRolesTable,
// ProjectsTable, VehiclesTable, DevicesTable,
// ProjectDevicePoolTable, VehicleDeviceRequirementsTable,
// TasksTable, VendorsTable, VendorPricingTable,
// VendorAssignmentsTable, TechniciansTable,
// InstallationCompletionsTable, VehicleInstalledDevicesTable,
// BillingSummariesTable, BillingLineItemsTable,
// CoupaSyncLogsTable, SalesforceOpportunitiesTable,
// LocationChangeRequestsTable, MessagesTable, AuditLogsTable

// ─── Database interface (root type for Kysely) ───────────────────────────────

export interface Database {
  schema_migrations: Schemamigrations;
  // All tables added in Phase 2
}
