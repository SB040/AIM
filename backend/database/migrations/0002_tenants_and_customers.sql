-- =============================================================================
-- 0002: Tenants and Customers
-- Tenants = the organization operating this platform (Motive)
-- Customers = companies that purchase installation services
-- =============================================================================

CREATE TABLE tenants (
  id           UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  name         VARCHAR(255) NOT NULL,
  slug         VARCHAR(100) NOT NULL UNIQUE,
  is_active    BOOLEAN     NOT NULL DEFAULT true,
  settings     JSONB       NOT NULL DEFAULT '{}',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_tenants_updated_at
  BEFORE UPDATE ON tenants
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- =============================================================================

CREATE TABLE customers (
  id              UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  name            VARCHAR(255) NOT NULL,
  code            VARCHAR(100),                     -- internal customer code / SF account ID
  contact_email   CITEXT,
  contact_phone   VARCHAR(50),
  billing_address TEXT,
  is_active       BOOLEAN      NOT NULL DEFAULT true,
  metadata        JSONB        NOT NULL DEFAULT '{}', -- flexible fields from SF
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_customers_tenant_id ON customers(tenant_id);
CREATE INDEX idx_customers_code      ON customers(code) WHERE code IS NOT NULL;

COMMENT ON TABLE tenants   IS 'Top-level organization tenant (Motive). Multi-tenant root.';
COMMENT ON TABLE customers IS 'Companies that purchase installation services. Scoped to tenant.';
