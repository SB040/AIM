-- =============================================================================
-- 0017: Seed — Development Demo Users
-- Creates the 4 demo personas shown on the login page in DEMO_MODE.
-- Requires: 0016 (tenant + roles already seeded)
-- =============================================================================

-- ─── Vendor: FleetInstalls Pro (Jordan Patel's company) ──────────────────────

INSERT INTO vendors (id, tenant_id, name, code, contact_email, contact_phone, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000100',
  '00000000-0000-0000-0000-000000000001',
  'FleetInstalls Pro', 'FIP-001',
  'ops@fleetinstallspro.dev', '+1-555-200-1000',
  true
)
ON CONFLICT (code, tenant_id) DO NOTHING;

-- Vendor pricing for FleetInstalls Pro
INSERT INTO vendor_pricing (id, vendor_id, tenant_id, install_cost_cents, uninstall_cost_cents, no_show_cost_cents, currency, effective_from)
VALUES (
  '00000000-0000-0000-0000-000000000110',
  '00000000-0000-0000-0000-000000000100',
  '00000000-0000-0000-0000-000000000001',
  7500, 5000, 3500, 'USD', NOW()
)
ON CONFLICT DO NOTHING;

-- ─── Customer: Acme Logistics (Sam Chen's company) ───────────────────────────

INSERT INTO customers (id, tenant_id, name, code, contact_email, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000200',
  '00000000-0000-0000-0000-000000000001',
  'Acme Logistics', 'ACME-001',
  'fleet@acmelogistics.dev',
  true
)
ON CONFLICT DO NOTHING;

-- ─── Demo Users ───────────────────────────────────────────────────────────────
-- Note: okta_user_id values are dev placeholders (not real Okta IDs).
-- In a real environment these would be populated on first Okta SSO login.

-- Sarah Johnson — Project Manager (internal)
INSERT INTO users (id, tenant_id, okta_user_id, email, full_name, user_type, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000301',
  '00000000-0000-0000-0000-000000000001',
  'dev|sarah.johnson',
  'sarah.johnson@motive.dev',
  'Sarah Johnson',
  'internal',
  true
)
ON CONFLICT (okta_user_id) DO NOTHING;

-- Alex Rivera — System Admin (internal)
INSERT INTO users (id, tenant_id, okta_user_id, email, full_name, user_type, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000302',
  '00000000-0000-0000-0000-000000000001',
  'dev|alex.rivera',
  'alex.rivera@motive.dev',
  'Alex Rivera',
  'internal',
  true
)
ON CONFLICT (okta_user_id) DO NOTHING;

-- Jordan Patel — Vendor Manager (vendor, linked to FleetInstalls Pro)
INSERT INTO users (id, tenant_id, okta_user_id, email, full_name, user_type, vendor_id, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000303',
  '00000000-0000-0000-0000-000000000001',
  'dev|jordan.patel',
  'jordan.patel@fleetinstallspro.dev',
  'Jordan Patel',
  'vendor',
  '00000000-0000-0000-0000-000000000100',
  true
)
ON CONFLICT (okta_user_id) DO NOTHING;

-- Sam Chen — Customer Admin (customer, linked to Acme Logistics)
INSERT INTO users (id, tenant_id, okta_user_id, email, full_name, user_type, customer_id, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000304',
  '00000000-0000-0000-0000-000000000001',
  'dev|sam.chen',
  'sam.chen@acmelogistics.dev',
  'Sam Chen',
  'customer',
  '00000000-0000-0000-0000-000000000200',
  true
)
ON CONFLICT (okta_user_id) DO NOTHING;

-- ─── Role assignments ─────────────────────────────────────────────────────────

-- Sarah Johnson → project_manager
INSERT INTO user_roles (user_id, role_id, tenant_id)
SELECT
  '00000000-0000-0000-0000-000000000301',
  '00000000-0000-0000-0000-000000000011',
  '00000000-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;

-- Alex Rivera → admin
INSERT INTO user_roles (user_id, role_id, tenant_id)
SELECT
  '00000000-0000-0000-0000-000000000302',
  '00000000-0000-0000-0000-000000000010',
  '00000000-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;

-- Jordan Patel → vendor_manager
INSERT INTO user_roles (user_id, role_id, tenant_id)
SELECT
  '00000000-0000-0000-0000-000000000303',
  '00000000-0000-0000-0000-000000000014',
  '00000000-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;

-- Sam Chen → customer_admin
INSERT INTO user_roles (user_id, role_id, tenant_id)
SELECT
  '00000000-0000-0000-0000-000000000304',
  '00000000-0000-0000-0000-000000000016',
  '00000000-0000-0000-0000-000000000001'
ON CONFLICT DO NOTHING;
