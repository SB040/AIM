-- =============================================================================
-- 0015: Seed — Permission Catalog
-- All permissions are seeded at deploy time. Never user-created.
-- =============================================================================

INSERT INTO permissions (id, key, module, description) VALUES
  -- Projects
  (uuid_generate_v4(), 'create_project',      'projects',    'Create a new installation project'),
  (uuid_generate_v4(), 'edit_project',         'projects',    'Edit project details and metadata'),
  (uuid_generate_v4(), 'delete_project',       'projects',    'Soft-delete a project'),
  (uuid_generate_v4(), 'view_project',         'projects',    'View project details'),
  (uuid_generate_v4(), 'change_project_status','projects',    'Advance project status state machine'),

  -- Vehicles
  (uuid_generate_v4(), 'upload_vehicles',      'vehicles',    'Bulk upload vehicles via CSV'),
  (uuid_generate_v4(), 'edit_vehicle',         'vehicles',    'Edit vehicle details'),
  (uuid_generate_v4(), 'view_vehicle',         'vehicles',    'View vehicle details'),
  (uuid_generate_v4(), 'change_vehicle_location','vehicles',  'Update vehicle location'),

  -- Devices
  (uuid_generate_v4(), 'manage_devices',       'devices',     'Add and edit device catalog entries'),
  (uuid_generate_v4(), 'view_devices',         'devices',     'View device catalog'),
  (uuid_generate_v4(), 'allocate_devices',     'devices',     'Allocate devices from pool to project'),

  -- Tasks
  (uuid_generate_v4(), 'generate_tasks',       'tasks',       'Trigger task auto-generation'),
  (uuid_generate_v4(), 'view_tasks',           'tasks',       'View task details'),
  (uuid_generate_v4(), 'assign_task',          'tasks',       'Assign technician to a task'),
  (uuid_generate_v4(), 'update_task_status',   'tasks',       'Update task status'),
  (uuid_generate_v4(), 'complete_task',        'tasks',       'Submit task completion'),
  (uuid_generate_v4(), 'mark_no_show',         'tasks',       'Mark a task as no-show'),
  (uuid_generate_v4(), 'view_all_vendor_tasks','tasks',       'View tasks across all vendors (ops only)'),

  -- Vendors
  (uuid_generate_v4(), 'manage_vendors',       'vendors',     'Create and edit vendor records'),
  (uuid_generate_v4(), 'view_vendors',         'vendors',     'View vendor list and details'),
  (uuid_generate_v4(), 'assign_vendor',        'vendors',     'Assign vendor to a project'),
  (uuid_generate_v4(), 'manage_vendor_pricing','vendors',     'Update vendor pricing'),
  (uuid_generate_v4(), 'download_tasks_csv',   'vendors',     'Download assigned tasks as CSV'),
  (uuid_generate_v4(), 'upload_schedule',      'vendors',     'Upload scheduling CSV'),

  -- Technicians
  (uuid_generate_v4(), 'manage_technicians',   'technicians', 'Create and edit technician profiles'),
  (uuid_generate_v4(), 'view_technicians',     'technicians', 'View technician details'),

  -- Billing
  (uuid_generate_v4(), 'generate_billing',     'billing',     'Generate billing summary for vendor'),
  (uuid_generate_v4(), 'view_billing',         'billing',     'View billing summaries'),
  (uuid_generate_v4(), 'approve_billing',      'billing',     'Approve billing summary for Coupa push'),
  (uuid_generate_v4(), 'submit_billing',       'billing',     'Vendor: submit billing summary'),
  (uuid_generate_v4(), 'view_own_billing',     'billing',     'Vendor: view own billing records'),

  -- Audit
  (uuid_generate_v4(), 'view_audit_log',       'audit',       'Read audit log entries'),
  (uuid_generate_v4(), 'export_audit_log',     'audit',       'Export audit log as CSV'),

  -- Users & Roles (Admin only)
  (uuid_generate_v4(), 'manage_users',         'users',       'Create, edit, and deactivate users'),
  (uuid_generate_v4(), 'manage_roles',         'roles',       'Edit role-permission mappings'),
  (uuid_generate_v4(), 'view_users',           'users',       'View user list'),

  -- Reports
  (uuid_generate_v4(), 'view_reports',         'reports',     'Access analytics reports'),

  -- Messaging
  (uuid_generate_v4(), 'send_message',         'messaging',   'Send messages in project thread'),
  (uuid_generate_v4(), 'view_messages',        'messaging',   'View project messages'),

  -- Location changes
  (uuid_generate_v4(), 'request_location_change','vehicles',  'Request a vehicle location change'),
  (uuid_generate_v4(), 'approve_location_change','vehicles',  'Approve or reject location change requests'),

  -- Customer portal
  (uuid_generate_v4(), 'view_project_progress','projects',    'Customer: view project progress'),
  (uuid_generate_v4(), 'view_assigned_vendors','vendors',     'Customer: view vendors on their project')

ON CONFLICT (key) DO NOTHING;
