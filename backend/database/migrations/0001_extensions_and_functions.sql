-- =============================================================================
-- 0001: PostgreSQL extensions and shared utility functions
-- =============================================================================

-- UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Cryptographic functions (checksums, hashing)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Case-insensitive text (for email lookups)
CREATE EXTENSION IF NOT EXISTS "citext";

-- =============================================================================
-- Shared trigger function: auto-set updated_at on every UPDATE
-- =============================================================================
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Shared ENUM types
-- =============================================================================

CREATE TYPE project_status AS ENUM (
  'draft',
  'active',
  'in_progress',
  'completed',
  'closed',
  'cancelled'
);

CREATE TYPE vehicle_status AS ENUM (
  'pending',
  'scheduled',
  'in_progress',
  'completed',
  'partially_completed',
  'failed'
);

CREATE TYPE task_type AS ENUM (
  'install',
  'uninstall'
);

CREATE TYPE task_status AS ENUM (
  'pending',
  'assigned',
  'scheduled',
  'in_progress',
  'completed',
  'failed',
  'no_show'
);

CREATE TYPE device_pool_status AS ENUM (
  'available',
  'installed',
  'failed',
  'returned'
);

CREATE TYPE billing_status AS ENUM (
  'draft',
  'submitted',
  'pushed_to_coupa',
  'coupa_synced',
  'paid'
);

CREATE TYPE user_type AS ENUM (
  'internal',
  'vendor',
  'customer'
);

CREATE TYPE location_change_status AS ENUM (
  'pending',
  'approved',
  'rejected'
);

CREATE TYPE message_sender_type AS ENUM (
  'internal',
  'vendor',
  'customer'
);

CREATE TYPE coupa_sync_status AS ENUM (
  'pending',
  'success',
  'failed',
  'retrying'
);
