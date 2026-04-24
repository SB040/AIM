-- =============================================================================
-- 0004: Role-Based Access Control (RBAC)
-- Dynamic system: roles and permissions are DB-driven, editable via Admin UI.
-- =============================================================================

CREATE TABLE roles (
  id           UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id    UUID         NOT NULL REFERENCES tenants(id),
  name         VARCHAR(100) NOT NULL,
  display_name VARCHAR(255) NOT NULL,
  description  TEXT,
  platform     VARCHAR(50)  NOT NULL DEFAULT 'internal', -- internal | vendor | customer
  is_system    BOOLEAN      NOT NULL DEFAULT false,       -- system roles cannot be deleted
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_roles_name_tenant UNIQUE (name, tenant_id)
);

CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON roles
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_roles_tenant_id ON roles(tenant_id);

-- =============================================================================

CREATE TABLE permissions (
  id          UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  key         VARCHAR(100) NOT NULL UNIQUE,  -- e.g. 'create_project', 'approve_invoice'
  module      VARCHAR(100) NOT NULL,         -- e.g. 'projects', 'invoices'
  description TEXT,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- =============================================================================

CREATE TABLE role_permissions (
  role_id       UUID NOT NULL REFERENCES roles(id)       ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  granted_by    UUID REFERENCES users(id),
  granted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE INDEX idx_role_permissions_role_id ON role_permissions(role_id);

-- =============================================================================

CREATE TABLE user_roles (
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id     UUID        NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  tenant_id   UUID        NOT NULL REFERENCES tenants(id),
  assigned_by UUID        REFERENCES users(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, role_id)
);

CREATE INDEX idx_user_roles_user_id   ON user_roles(user_id);
CREATE INDEX idx_user_roles_role_id   ON user_roles(role_id);
CREATE INDEX idx_user_roles_tenant_id ON user_roles(tenant_id);

COMMENT ON TABLE roles            IS 'Tenant-scoped roles. System roles cannot be deleted.';
COMMENT ON TABLE permissions      IS 'Global permission catalog. Seeded at deploy time.';
COMMENT ON TABLE role_permissions IS 'Role-to-permission mapping. Editable via Admin UI.';
COMMENT ON TABLE user_roles       IS 'User-to-role assignment. Tenant-scoped.';
