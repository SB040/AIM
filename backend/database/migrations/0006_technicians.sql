-- =============================================================================
-- 0006: Technicians
-- Field workers who perform installations.
-- Can be internal (Motive staff) or vendor-side.
-- =============================================================================

CREATE TABLE technicians (
  id            UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id     UUID         NOT NULL REFERENCES tenants(id),
  vendor_id     UUID         REFERENCES vendors(id),  -- NULL = internal technician
  user_id       UUID         REFERENCES users(id),    -- linked system user if any
  full_name     VARCHAR(255) NOT NULL,
  email         CITEXT,
  phone         VARCHAR(50),
  employee_id   VARCHAR(100),                          -- internal or vendor employee ID
  is_active     BOOLEAN      NOT NULL DEFAULT true,
  metadata      JSONB        NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ
);

CREATE TRIGGER trg_technicians_updated_at
  BEFORE UPDATE ON technicians
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_technicians_tenant_id ON technicians(tenant_id);
CREATE INDEX idx_technicians_vendor_id ON technicians(vendor_id) WHERE vendor_id IS NOT NULL;
CREATE INDEX idx_technicians_user_id   ON technicians(user_id)   WHERE user_id IS NOT NULL;

COMMENT ON TABLE technicians IS 'Field workers. Can be internal or vendor-side. Assigned to tasks.';
