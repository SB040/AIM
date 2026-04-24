-- =============================================================================
-- 0010: Tasks and No-Shows
-- Tasks are auto-generated from vehicle device requirements.
-- State machine: pending → assigned → scheduled → in_progress → completed|failed|no_show
-- =============================================================================

CREATE TABLE tasks (
  id               UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id        UUID        NOT NULL REFERENCES tenants(id),
  project_id       UUID        NOT NULL REFERENCES projects(id),
  vehicle_id       UUID        NOT NULL REFERENCES vehicles(id),

  type             task_type   NOT NULL,                    -- install | uninstall
  status           task_status NOT NULL DEFAULT 'pending',

  -- Device info: type known upfront, serial assigned at completion
  device_type_code VARCHAR(100) NOT NULL,
  device_serial    VARCHAR(100),                            -- NULL until completion
  requirement_id   UUID        REFERENCES vehicle_device_requirements(id),

  -- Assignment
  vendor_id        UUID        REFERENCES vendors(id),
  technician_id    UUID        REFERENCES technicians(id),

  -- Scheduling
  scheduled_date   DATE,
  scheduled_time   TIME,

  -- Completion tracking
  completed_at     TIMESTAMPTZ,
  failed_at        TIMESTAMPTZ,
  failure_reason   TEXT,

  notes            TEXT,
  internal_notes   TEXT,                                    -- not visible to vendor/customer

  -- Ordering
  sequence_order   SMALLINT    NOT NULL DEFAULT 1,          -- for multi-task vehicles

  created_by       UUID        REFERENCES users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at       TIMESTAMPTZ,

  -- Device serial globally unique across completed tasks
  CONSTRAINT uq_task_device_serial
    UNIQUE (device_serial)
    DEFERRABLE INITIALLY DEFERRED
);

CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_tasks_tenant_id      ON tasks(tenant_id);
CREATE INDEX idx_tasks_project_id     ON tasks(project_id);
CREATE INDEX idx_tasks_vehicle_id     ON tasks(vehicle_id);
CREATE INDEX idx_tasks_vendor_id      ON tasks(vendor_id) WHERE vendor_id IS NOT NULL;
CREATE INDEX idx_tasks_technician_id  ON tasks(technician_id) WHERE technician_id IS NOT NULL;
CREATE INDEX idx_tasks_status         ON tasks(status);
CREATE INDEX idx_tasks_type           ON tasks(type);
CREATE INDEX idx_tasks_scheduled_date ON tasks(scheduled_date) WHERE scheduled_date IS NOT NULL;
CREATE INDEX idx_tasks_device_serial  ON tasks(device_serial) WHERE device_serial IS NOT NULL;

-- =============================================================================
-- Now that tasks table exists, add FK from project_device_pool to tasks
-- =============================================================================
ALTER TABLE project_device_pool
  ADD CONSTRAINT fk_pdp_task_id
  FOREIGN KEY (task_id) REFERENCES tasks(id);

-- =============================================================================
-- No-shows
-- Created when a vendor marks a task as NO_SHOW.
-- Cost snapshot is taken at creation time (immutable).
-- =============================================================================

CREATE TABLE no_shows (
  id                  UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id           UUID        NOT NULL REFERENCES tenants(id),
  task_id             UUID        NOT NULL REFERENCES tasks(id) UNIQUE,
  project_id          UUID        NOT NULL REFERENCES projects(id),
  vendor_id           UUID        NOT NULL REFERENCES vendors(id),

  reason              VARCHAR(255) NOT NULL,
  reason_details      TEXT,

  -- Cost snapshot at time of no-show (immutable)
  cost_cents          BIGINT      NOT NULL CHECK (cost_cents >= 0),
  currency            VARCHAR(3)  NOT NULL DEFAULT 'USD',

  reported_by         UUID        REFERENCES users(id),
  reported_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_no_shows_tenant_id  ON no_shows(tenant_id);
CREATE INDEX idx_no_shows_project_id ON no_shows(project_id);
CREATE INDEX idx_no_shows_vendor_id  ON no_shows(vendor_id);

COMMENT ON TABLE tasks     IS 'Work items auto-generated from vehicle requirements. Strict state machine.';
COMMENT ON TABLE no_shows  IS 'No-show records. Cost snapshot immutable at creation. One per task.';
