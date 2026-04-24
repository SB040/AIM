-- =============================================================================
-- 0019: Work Orders (Sub Projects) and Coupa PO linkage
--
-- A Work Order groups N tasks under one (project, vendor) pairing.
-- It is the artifact partners see, schedule against, and bill against.
-- Coupa POs are drafted at WO assignment time and tracked here.
-- =============================================================================

CREATE TYPE work_order_status AS ENUM (
  'draft',
  'po_pending',
  'po_approved',
  'in_progress',
  'completed',
  'cancelled',
  'po_rejected'
);

CREATE TABLE IF NOT EXISTS work_orders (
  id                 UUID              PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id          UUID              NOT NULL REFERENCES tenants(id),
  project_id         UUID              NOT NULL REFERENCES projects(id),
  vendor_id          UUID              REFERENCES vendors(id),
  code               VARCHAR(80)       NOT NULL,
  name               VARCHAR(500)      NOT NULL,
  scope_notes        TEXT,
  site_name          VARCHAR(255),
  site_address       TEXT,
  target_start_date  DATE,
  target_end_date    DATE,
  vehicle_count      INTEGER           NOT NULL DEFAULT 0,
  task_count         INTEGER           NOT NULL DEFAULT 0,
  completed_tasks    INTEGER           NOT NULL DEFAULT 0,
  status             work_order_status NOT NULL DEFAULT 'draft',
  status_reason      TEXT,
  status_changed_at  TIMESTAMPTZ,

  coupa_po_number    VARCHAR(120),
  coupa_po_status    VARCHAR(60),
  coupa_drafted_at   TIMESTAMPTZ,
  coupa_approved_at  TIMESTAMPTZ,

  cancelled_at       TIMESTAMPTZ,
  cancelled_by       UUID              REFERENCES users(id),

  created_by         UUID              REFERENCES users(id),
  created_at         TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  deleted_at         TIMESTAMPTZ,

  CONSTRAINT uq_work_order_code UNIQUE (tenant_id, code)
);

CREATE TRIGGER trg_work_orders_updated_at
  BEFORE UPDATE ON work_orders
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX IF NOT EXISTS idx_wo_tenant   ON work_orders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_wo_project  ON work_orders(project_id);
CREATE INDEX IF NOT EXISTS idx_wo_vendor   ON work_orders(vendor_id) WHERE vendor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_wo_status   ON work_orders(status);

-- Optional WO link from each task (back-fillable; nullable for now)
ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS work_order_id UUID REFERENCES work_orders(id);

CREATE INDEX IF NOT EXISTS idx_tasks_work_order ON tasks(work_order_id) WHERE work_order_id IS NOT NULL;

COMMENT ON TABLE work_orders IS
  'Sub Project / Work Order. Groups tasks under a (project, vendor) pairing. ' ||
  'Coupa PO drafts when vendor is assigned. Partner schedules against the WO.';
