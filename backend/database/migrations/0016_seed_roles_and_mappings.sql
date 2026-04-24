-- =============================================================================
-- 0016: Seed — System Roles and Default Permission Mappings
-- Roles are seeded per-tenant at tenant provisioning time.
-- This seed creates a template tenant + all system roles for development.
-- =============================================================================

-- Dev/seed tenant (used in development only)
INSERT INTO tenants (id, name, slug, is_active)
VALUES ('00000000-0000-0000-0000-000000000001', 'Motive (Dev)', 'motive-dev', true)
ON CONFLICT (slug) DO NOTHING;

-- =============================================================================
-- Helper: insert role and map permissions in one block
-- =============================================================================

-- ADMIN
WITH role AS (
  INSERT INTO roles (id, tenant_id, name, display_name, description, platform, is_system)
  VALUES (
    '00000000-0000-0000-0000-000000000010',
    '00000000-0000-0000-0000-000000000001',
    'admin', 'Administrator',
    'Full access. Manages users, roles, and system configuration.',
    'internal', true
  )
  ON CONFLICT (name, tenant_id) DO UPDATE SET display_name = EXCLUDED.display_name
  RETURNING id
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT role.id, p.id FROM role, permissions p
ON CONFLICT DO NOTHING;

-- PROJECT MANAGER
WITH role AS (
  INSERT INTO roles (id, tenant_id, name, display_name, description, platform, is_system)
  VALUES (
    '00000000-0000-0000-0000-000000000011',
    '00000000-0000-0000-0000-000000000001',
    'project_manager', 'Project Manager',
    'Runs projects, assigns vendors, tracks execution.',
    'internal', true
  )
  ON CONFLICT (name, tenant_id) DO UPDATE SET display_name = EXCLUDED.display_name
  RETURNING id
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT role.id, p.id FROM role, permissions p
WHERE p.key IN (
  'create_project','edit_project','view_project','change_project_status',
  'upload_vehicles','edit_vehicle','view_vehicle','change_vehicle_location',
  'view_devices','allocate_devices','generate_tasks','view_tasks',
  'assign_task','update_task_status','view_all_vendor_tasks',
  'manage_vendors','view_vendors','assign_vendor','manage_vendor_pricing',
  'download_tasks_csv','upload_schedule','manage_technicians','view_technicians',
  'generate_billing','view_billing','approve_billing',
  'view_reports','send_message','view_messages','approve_location_change'
)
ON CONFLICT DO NOTHING;

-- INTERNAL TECHNICIAN
WITH role AS (
  INSERT INTO roles (id, tenant_id, name, display_name, description, platform, is_system)
  VALUES (
    '00000000-0000-0000-0000-000000000012',
    '00000000-0000-0000-0000-000000000001',
    'technician', 'Technician',
    'Executes installations. Updates task progress.',
    'internal', true
  )
  ON CONFLICT (name, tenant_id) DO UPDATE SET display_name = EXCLUDED.display_name
  RETURNING id
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT role.id, p.id FROM role, permissions p
WHERE p.key IN (
  'view_project','view_vehicle','view_tasks','update_task_status',
  'complete_task','mark_no_show','view_technicians'
)
ON CONFLICT DO NOTHING;

-- FINANCE
WITH role AS (
  INSERT INTO roles (id, tenant_id, name, display_name, description, platform, is_system)
  VALUES (
    '00000000-0000-0000-0000-000000000013',
    '00000000-0000-0000-0000-000000000001',
    'finance', 'Finance',
    'Approves billing summaries and manages financial records.',
    'internal', true
  )
  ON CONFLICT (name, tenant_id) DO UPDATE SET display_name = EXCLUDED.display_name
  RETURNING id
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT role.id, p.id FROM role, permissions p
WHERE p.key IN (
  'view_project','view_vehicle','view_tasks','view_vendors',
  'view_billing','approve_billing','view_audit_log','export_audit_log','view_reports'
)
ON CONFLICT DO NOTHING;

-- VENDOR MANAGER
WITH role AS (
  INSERT INTO roles (id, tenant_id, name, display_name, description, platform, is_system)
  VALUES (
    '00000000-0000-0000-0000-000000000014',
    '00000000-0000-0000-0000-000000000001',
    'vendor_manager', 'Vendor Manager',
    'Manages vendor operations, scheduling, and billing.',
    'vendor', true
  )
  ON CONFLICT (name, tenant_id) DO UPDATE SET display_name = EXCLUDED.display_name
  RETURNING id
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT role.id, p.id FROM role, permissions p
WHERE p.key IN (
  'view_project','view_vehicle','view_tasks','update_task_status',
  'mark_no_show','download_tasks_csv','upload_schedule',
  'submit_billing','view_own_billing','send_message','view_messages'
)
ON CONFLICT DO NOTHING;

-- VENDOR TECHNICIAN
WITH role AS (
  INSERT INTO roles (id, tenant_id, name, display_name, description, platform, is_system)
  VALUES (
    '00000000-0000-0000-0000-000000000015',
    '00000000-0000-0000-0000-000000000001',
    'vendor_technician', 'Vendor Technician',
    'Field worker. Limited system access — executes installs only.',
    'vendor', true
  )
  ON CONFLICT (name, tenant_id) DO UPDATE SET display_name = EXCLUDED.display_name
  RETURNING id
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT role.id, p.id FROM role, permissions p
WHERE p.key IN (
  'view_project','view_tasks','update_task_status','complete_task',
  'mark_no_show','download_tasks_csv'
)
ON CONFLICT DO NOTHING;

-- CUSTOMER ADMIN
WITH role AS (
  INSERT INTO roles (id, tenant_id, name, display_name, description, platform, is_system)
  VALUES (
    '00000000-0000-0000-0000-000000000016',
    '00000000-0000-0000-0000-000000000001',
    'customer_admin', 'Customer Admin',
    'Read-only visibility into their projects. Can make requests and send messages.',
    'customer', true
  )
  ON CONFLICT (name, tenant_id) DO UPDATE SET display_name = EXCLUDED.display_name
  RETURNING id
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT role.id, p.id FROM role, permissions p
WHERE p.key IN (
  'view_project','view_project_progress','view_vehicle','view_assigned_vendors',
  'request_location_change','send_message','view_messages'
)
ON CONFLICT DO NOTHING;

-- CUSTOMER VIEWER
WITH role AS (
  INSERT INTO roles (id, tenant_id, name, display_name, description, platform, is_system)
  VALUES (
    '00000000-0000-0000-0000-000000000017',
    '00000000-0000-0000-0000-000000000001',
    'customer_viewer', 'Customer Viewer',
    'Read-only access to project progress. No actions.',
    'customer', true
  )
  ON CONFLICT (name, tenant_id) DO UPDATE SET display_name = EXCLUDED.display_name
  RETURNING id
)
INSERT INTO role_permissions (role_id, permission_id)
SELECT role.id, p.id FROM role, permissions p
WHERE p.key IN (
  'view_project','view_project_progress','view_vehicle',
  'view_assigned_vendors','view_messages'
)
ON CONFLICT DO NOTHING;

-- Seed device types for development
INSERT INTO device_types (tenant_id, code, name, manufacturer, description)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'GPS_TRACKER',   'GPS Tracker',        'Motive', 'Primary GPS tracking device'),
  ('00000000-0000-0000-0000-000000000001', 'DASHCAM',        'Dashcam',            'Motive', 'AI dashcam with event detection'),
  ('00000000-0000-0000-0000-000000000001', 'ELD',            'ELD',                'Motive', 'Electronic Logging Device'),
  ('00000000-0000-0000-0000-000000000001', 'ASSET_TRACKER',  'Asset Tracker',      'Motive', 'Non-powered asset tracker'),
  ('00000000-0000-0000-0000-000000000001', 'TEMP_SENSOR',    'Temperature Sensor', 'Motive', 'Refrigerated trailer sensor')
ON CONFLICT (code, tenant_id) DO NOTHING;
