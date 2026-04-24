-- =============================================================================
-- 0003: Users and Authentication
-- Users are mapped from Okta SSO. No password storage.
-- =============================================================================

CREATE TABLE users (
  id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID        NOT NULL REFERENCES tenants(id),
  okta_user_id    VARCHAR(255) NOT NULL UNIQUE,     -- Okta `sub` claim — immutable
  email           CITEXT      NOT NULL,
  full_name       VARCHAR(255) NOT NULL,
  user_type       user_type   NOT NULL DEFAULT 'internal',
  vendor_id       UUID,                              -- FK added after vendors table
  customer_id     UUID,                              -- FK added after customers table
  is_active       BOOLEAN     NOT NULL DEFAULT true,
  last_login_at   TIMESTAMPTZ,
  metadata        JSONB       NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,
  CONSTRAINT uq_users_email_tenant UNIQUE (email, tenant_id)
);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_users_tenant_id    ON users(tenant_id);
CREATE INDEX idx_users_okta_user_id ON users(okta_user_id);
CREATE INDEX idx_users_email        ON users(email);
CREATE INDEX idx_users_vendor_id    ON users(vendor_id) WHERE vendor_id IS NOT NULL;
CREATE INDEX idx_users_customer_id  ON users(customer_id) WHERE customer_id IS NOT NULL;

-- =============================================================================
-- Refresh tokens (one active token per user, rotated on each use)
-- =============================================================================

CREATE TABLE refresh_tokens (
  id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  VARCHAR(64) NOT NULL UNIQUE,           -- SHA-256 of the actual token
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  ip_address  INET,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id    ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_token_hash ON refresh_tokens(token_hash);
CREATE INDEX idx_refresh_tokens_expires_at ON refresh_tokens(expires_at);

COMMENT ON TABLE users          IS 'Internal users mapped from Okta SSO. No passwords stored here.';
COMMENT ON TABLE refresh_tokens IS 'Hashed refresh tokens. Rotated on each use. Revoked on logout.';
