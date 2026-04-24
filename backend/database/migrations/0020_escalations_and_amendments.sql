-- =============================================================================
-- 0020: Escalations, Scope Amendments, Completion Snapshots
-- =============================================================================

-- ─── Escalations (24h no-show, SLA breach, etc.) ──────────────────────────────
CREATE TYPE escalation_status AS ENUM ('open','acknowledged','resolved','dismissed');

CREATE TABLE IF NOT EXISTS escalations (
  id              UUID              PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID              NOT NULL REFERENCES tenants(id),
  project_id      UUID              REFERENCES projects(id),
  work_order_id   UUID              REFERENCES work_orders(id),
  task_id         UUID              REFERENCES tasks(id),
  no_show_id      UUID              REFERENCES no_shows(id),
  reason_code     VARCHAR(60)       NOT NULL,
  severity        VARCHAR(20)       NOT NULL DEFAULT 'medium',
  summary         TEXT              NOT NULL,
  raised_to_user_id UUID            REFERENCES users(id),
  status          escalation_status NOT NULL DEFAULT 'open',
  resolution_notes TEXT,
  resolved_by     UUID              REFERENCES users(id),
  resolved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ       NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_escalations_updated_at
  BEFORE UPDATE ON escalations
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX IF NOT EXISTS idx_esc_tenant   ON escalations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_esc_project  ON escalations(project_id);
CREATE INDEX IF NOT EXISTS idx_esc_open     ON escalations(status) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_esc_assignee ON escalations(raised_to_user_id) WHERE raised_to_user_id IS NOT NULL;

-- ─── Scope amendments (mid-project change orders) ─────────────────────────────
CREATE TYPE scope_amendment_status AS ENUM ('draft','submitted','approved','rejected','applied');

CREATE TABLE IF NOT EXISTS scope_amendments (
  id              UUID                    PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID                    NOT NULL REFERENCES tenants(id),
  project_id      UUID                    NOT NULL REFERENCES projects(id),
  work_order_id   UUID                    REFERENCES work_orders(id),
  initiated_by    UUID                    NOT NULL REFERENCES users(id),
  reason          TEXT                    NOT NULL,
  delta_devices   INTEGER                 NOT NULL DEFAULT 0,
  delta_vehicles  INTEGER                 NOT NULL DEFAULT 0,
  delta_cost_cents BIGINT                 NOT NULL DEFAULT 0,
  payload         JSONB                   NOT NULL DEFAULT '{}',
  status          scope_amendment_status  NOT NULL DEFAULT 'draft',
  approved_by     UUID                    REFERENCES users(id),
  approved_at     TIMESTAMPTZ,
  applied_at      TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_scope_amendments_updated_at
  BEFORE UPDATE ON scope_amendments
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX IF NOT EXISTS idx_amend_tenant  ON scope_amendments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_amend_project ON scope_amendments(project_id);
CREATE INDEX IF NOT EXISTS idx_amend_status  ON scope_amendments(status);

-- ─── Completion snapshots (immutable project closeout artifact) ───────────────
CREATE TABLE IF NOT EXISTS completion_snapshots (
  id              UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  project_id      UUID         NOT NULL REFERENCES projects(id),
  generated_by    UUID         REFERENCES users(id),
  payload         JSONB        NOT NULL,
  total_vehicles  INTEGER      NOT NULL DEFAULT 0,
  total_tasks     INTEGER      NOT NULL DEFAULT 0,
  completed_tasks INTEGER      NOT NULL DEFAULT 0,
  failed_tasks    INTEGER      NOT NULL DEFAULT 0,
  no_show_tasks   INTEGER      NOT NULL DEFAULT 0,
  total_cost_cents BIGINT      NOT NULL DEFAULT 0,
  generated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Append-only — one or more snapshots per project (re-generation supported)
CREATE INDEX IF NOT EXISTS idx_snap_tenant  ON completion_snapshots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_snap_project ON completion_snapshots(project_id);

CREATE OR REPLACE RULE completion_snapshots_no_update AS
  ON UPDATE TO completion_snapshots DO INSTEAD NOTHING;

COMMENT ON TABLE escalations         IS '24h no-show, SLA breach, partner-flagged capacity issues. Routed to IL/PM.';
COMMENT ON TABLE scope_amendments    IS 'Mid-project change orders. Triggers Coupa PO amendment when applied.';
COMMENT ON TABLE completion_snapshots IS 'Immutable closeout artifact. Append-only.';
