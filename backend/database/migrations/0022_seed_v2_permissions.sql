-- =============================================================================
-- 0022: Seed — V2 Permissions and role mappings for the build-out
-- =============================================================================

INSERT INTO permissions (id, key, module, description) VALUES
  -- Admin tooling
  (uuid_generate_v4(), 'impersonate_user',    'admin',           'Start View As impersonation'),
  (uuid_generate_v4(), 'grant_permissions',   'admin',           'Create / revoke OOO permission grants'),

  -- Team / IL
  (uuid_generate_v4(), 'manage_team',         'team',            'Set team-lead flag and manager assignments'),
  (uuid_generate_v4(), 'view_team',           'team',            'View team rollup as an IL'),

  -- Work Orders
  (uuid_generate_v4(), 'view_work_order',     'work_orders',     'View work orders'),
  (uuid_generate_v4(), 'manage_work_orders',  'work_orders',     'Create / update work orders'),

  -- Escalations
  (uuid_generate_v4(), 'view_escalation',     'escalations',     'View escalation queue'),
  (uuid_generate_v4(), 'resolve_escalation',  'escalations',     'Resolve / dismiss escalations'),

  -- Scope amendments
  (uuid_generate_v4(), 'submit_amendment',    'scope_amendments','Submit a scope amendment'),
  (uuid_generate_v4(), 'decide_amendment',    'scope_amendments','Approve / reject amendments'),

  -- Snapshots
  (uuid_generate_v4(), 'generate_snapshot',   'snapshots',       'Generate a project completion snapshot'),

  -- Fleet App
  (uuid_generate_v4(), 'fleet_sync',          'fleet_app',       'Pull / link Fleet App vehicles'),

  -- Documents + signing
  (uuid_generate_v4(), 'manage_documents',    'documents',       'Create documents that require signature'),
  (uuid_generate_v4(), 'sign_documents',      'documents',       'Sign / decline documents'),

  -- Service requests
  (uuid_generate_v4(), 'create_service_request', 'service_requests', 'Raise a customer service request'),
  (uuid_generate_v4(), 'manage_service_requests','service_requests', 'Triage and resolve service requests'),

  -- Customer-facing invoice view
  (uuid_generate_v4(), 'view_own_invoices',   'billing',         'Customer: view own invoice history')
ON CONFLICT (key) DO NOTHING;

-- Grant new permissions to ADMIN (full access)
INSERT INTO role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000010'::uuid, p.id
  FROM permissions p
 WHERE p.key IN (
   'impersonate_user','grant_permissions','manage_team','view_team',
   'view_work_order','manage_work_orders','view_escalation','resolve_escalation',
   'submit_amendment','decide_amendment','generate_snapshot','fleet_sync',
   'manage_documents','sign_documents','create_service_request','manage_service_requests'
 )
ON CONFLICT DO NOTHING;

-- PROJECT MANAGER
INSERT INTO role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000011'::uuid, p.id
  FROM permissions p
 WHERE p.key IN (
   'view_team','view_work_order','manage_work_orders',
   'view_escalation','resolve_escalation',
   'submit_amendment','decide_amendment','generate_snapshot','fleet_sync',
   'manage_documents','create_service_request','manage_service_requests'
 )
ON CONFLICT DO NOTHING;

-- VENDOR MANAGER (work orders + amendments)
INSERT INTO role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000014'::uuid, p.id
  FROM permissions p
 WHERE p.key IN ('view_work_order','submit_amendment')
ON CONFLICT DO NOTHING;

-- CUSTOMER ADMIN (sign docs, raise SRs, view invoices, fleet sync)
INSERT INTO role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000016'::uuid, p.id
  FROM permissions p
 WHERE p.key IN (
   'sign_documents','create_service_request','view_own_invoices','fleet_sync'
 )
ON CONFLICT DO NOTHING;

-- CUSTOMER VIEWER (read-only invoices)
INSERT INTO role_permissions (role_id, permission_id)
SELECT '00000000-0000-0000-0000-000000000017'::uuid, p.id
  FROM permissions p
 WHERE p.key IN ('view_own_invoices')
ON CONFLICT DO NOTHING;

COMMENT ON TABLE permissions IS
  'Global permission catalog. V2 build-out added admin/IL/WO/escalation/amendment/snapshot/fleet/doc/SR/invoice keys.';
