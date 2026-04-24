-- =============================================================================
-- 0014: Audit Logs — Append-Only, Immutable
-- Every system mutation produces one audit record.
-- NO UPDATE or DELETE permissions should ever be granted on this table.
-- =============================================================================

CREATE TABLE audit_logs (
  id             UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id      UUID        NOT NULL REFERENCES tenants(id),

  -- Actor
  actor_id       UUID        REFERENCES users(id),
  actor_type     VARCHAR(50) NOT NULL DEFAULT 'user',  -- 'user' | 'system' | 'api'
  actor_email    VARCHAR(255),                          -- denormalized snapshot

  -- Action
  action         VARCHAR(100) NOT NULL,  -- 'create_project', 'complete_task', etc.
  module         VARCHAR(100) NOT NULL,  -- 'projects', 'tasks', 'billing', etc.

  -- Entity
  entity_type    VARCHAR(100) NOT NULL,  -- 'project', 'task', 'vehicle', etc.
  entity_id      UUID,

  -- State snapshot (before and after the change)
  before_state   JSONB,
  after_state    JSONB,

  -- Request context
  ip_address     INET,
  user_agent     TEXT,
  correlation_id VARCHAR(36),

  -- Additional context
  metadata       JSONB        NOT NULL DEFAULT '{}',

  -- Immutable timestamp — set by DB, never by application
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()

  -- NOTE: No updated_at, no deleted_at. This table is append-only.
);

-- Partial indexes for common audit queries
CREATE INDEX idx_audit_tenant_id      ON audit_logs(tenant_id);
CREATE INDEX idx_audit_actor_id       ON audit_logs(actor_id) WHERE actor_id IS NOT NULL;
CREATE INDEX idx_audit_entity         ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_action         ON audit_logs(action);
CREATE INDEX idx_audit_module         ON audit_logs(module);
CREATE INDEX idx_audit_created_at     ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_correlation_id ON audit_logs(correlation_id) WHERE correlation_id IS NOT NULL;

-- Prevent any modifications to audit_logs (belt + suspenders on top of app-layer controls)
CREATE OR REPLACE RULE audit_logs_no_update AS
  ON UPDATE TO audit_logs DO INSTEAD NOTHING;

CREATE OR REPLACE RULE audit_logs_no_delete AS
  ON DELETE TO audit_logs DO INSTEAD NOTHING;

COMMENT ON TABLE audit_logs IS
  'Immutable append-only audit trail. Every system mutation logged here. '
  'DB-level rules prevent UPDATE and DELETE. SOC2 compliance requirement.';
