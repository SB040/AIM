-- =============================================================================
-- 0009: Device Catalog, Project Device Pool, and Vendor Assignments
-- Device serials come from Salesforce order. Pool allocated per project.
-- Vehicle↔serial relationship only exists after completion.
-- =============================================================================

-- Device type catalog (admin-managed lookup)
CREATE TABLE device_types (
  id           UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id    UUID         NOT NULL REFERENCES tenants(id),
  code         VARCHAR(100) NOT NULL,           -- 'GPS_TRACKER', 'DASHCAM', 'TEMP_SENSOR'
  name         VARCHAR(255) NOT NULL,
  manufacturer VARCHAR(255),
  model        VARCHAR(255),
  description  TEXT,
  is_active    BOOLEAN      NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_device_types_code_tenant UNIQUE (code, tenant_id)
);

CREATE TRIGGER trg_device_types_updated_at
  BEFORE UPDATE ON device_types
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_device_types_tenant_id ON device_types(tenant_id);

-- =============================================================================
-- Project device pool
-- Device serials allocated to a project from the Salesforce order.
-- Serial numbers known upfront; vehicle assignment happens at completion.
-- =============================================================================

CREATE TABLE project_device_pool (
  id               UUID              PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id       UUID              NOT NULL REFERENCES projects(id),
  tenant_id        UUID              NOT NULL REFERENCES tenants(id),
  device_serial    VARCHAR(100)      NOT NULL,
  device_type_code VARCHAR(100)      NOT NULL,
  status           device_pool_status NOT NULL DEFAULT 'available',

  -- Set only after completion
  vehicle_id       UUID              REFERENCES vehicles(id),
  task_id          UUID,                                   -- FK added after tasks table

  -- From Salesforce order
  sf_order_line_id VARCHAR(255),

  created_at       TIMESTAMPTZ       NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ       NOT NULL DEFAULT NOW(),

  -- Serial must be globally unique (a device can only be in one place)
  CONSTRAINT uq_device_serial UNIQUE (device_serial)
);

CREATE TRIGGER trg_project_device_pool_updated_at
  BEFORE UPDATE ON project_device_pool
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_pdp_project_id     ON project_device_pool(project_id);
CREATE INDEX idx_pdp_tenant_id      ON project_device_pool(tenant_id);
CREATE INDEX idx_pdp_device_serial  ON project_device_pool(device_serial);
CREATE INDEX idx_pdp_status         ON project_device_pool(status);
CREATE INDEX idx_pdp_device_type    ON project_device_pool(device_type_code);

-- =============================================================================
-- Vendor assignments: which vendor(s) are on which project
-- =============================================================================

CREATE TABLE vendor_assignments (
  id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id  UUID        NOT NULL REFERENCES projects(id),
  vendor_id   UUID        NOT NULL REFERENCES vendors(id),
  tenant_id   UUID        NOT NULL REFERENCES tenants(id),
  scope_notes TEXT,
  assigned_by UUID        REFERENCES users(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  removed_at  TIMESTAMPTZ,
  CONSTRAINT uq_vendor_assignment UNIQUE (project_id, vendor_id)
);

CREATE INDEX idx_vendor_assignments_project_id ON vendor_assignments(project_id);
CREATE INDEX idx_vendor_assignments_vendor_id  ON vendor_assignments(vendor_id);
CREATE INDEX idx_vendor_assignments_tenant_id  ON vendor_assignments(tenant_id);

COMMENT ON TABLE device_types         IS 'Admin-managed device type catalog.';
COMMENT ON TABLE project_device_pool  IS 'Devices from SF order allocated to project. Serials globally unique.';
COMMENT ON TABLE vendor_assignments   IS 'Which vendors are assigned to which projects.';
