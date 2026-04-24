-- =============================================================================
-- 0005: Vendors
-- External service providers who perform installations.
-- =============================================================================

CREATE TABLE vendors (
  id            UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id     UUID         NOT NULL REFERENCES tenants(id),
  name          VARCHAR(255) NOT NULL,
  code          VARCHAR(100),                       -- internal vendor code
  contact_email CITEXT,
  contact_phone VARCHAR(50),
  address       TEXT,
  is_active     BOOLEAN      NOT NULL DEFAULT true,
  metadata      JSONB        NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ,
  CONSTRAINT uq_vendors_code_tenant UNIQUE (code, tenant_id)
);

CREATE TRIGGER trg_vendors_updated_at
  BEFORE UPDATE ON vendors
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_vendors_tenant_id ON vendors(tenant_id);

-- =============================================================================
-- Vendor pricing: install / uninstall / no-show costs (in cents, USD)
-- Versioned by effective_from — latest active pricing is used for billing.
-- =============================================================================

CREATE TABLE vendor_pricing (
  id                    UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  vendor_id             UUID        NOT NULL REFERENCES vendors(id),
  tenant_id             UUID        NOT NULL REFERENCES tenants(id),
  install_cost_cents    BIGINT      NOT NULL CHECK (install_cost_cents >= 0),
  uninstall_cost_cents  BIGINT      NOT NULL CHECK (uninstall_cost_cents >= 0),
  no_show_cost_cents    BIGINT      NOT NULL CHECK (no_show_cost_cents >= 0),
  currency              VARCHAR(3)  NOT NULL DEFAULT 'USD',
  effective_from        DATE        NOT NULL,
  effective_to          DATE,                       -- NULL = currently active
  created_by            UUID        REFERENCES users(id),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_vendor_pricing_dates
    CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE INDEX idx_vendor_pricing_vendor_id ON vendor_pricing(vendor_id);
CREATE INDEX idx_vendor_pricing_effective ON vendor_pricing(vendor_id, effective_from DESC);

-- =============================================================================
-- Now that vendors exists, add FK from users back to vendors
-- =============================================================================
ALTER TABLE users
  ADD CONSTRAINT fk_users_vendor_id
  FOREIGN KEY (vendor_id) REFERENCES vendors(id);

ALTER TABLE users
  ADD CONSTRAINT fk_users_customer_id
  FOREIGN KEY (customer_id) REFERENCES customers(id);

COMMENT ON TABLE vendors        IS 'External service providers. Tenant-scoped.';
COMMENT ON TABLE vendor_pricing IS 'Versioned pricing per vendor. Costs stored in cents.';
