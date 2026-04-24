// ─── User & Auth ─────────────────────────────────────────────
export type UserType = 'internal' | 'vendor' | 'customer';
export type Platform = 'internal' | 'vendor' | 'customer';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  tenant_id: string;
  user_type: UserType;
  roles: string[];
  permissions: string[];
  vendor_id?: string;
  customer_id?: string;
}

// ─── API Envelope ────────────────────────────────────────────
export interface ApiResponse<T> {
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    total_pages?: number;
  };
  error?: null;
}

export interface ApiError {
  data: null;
  error: {
    type: string;
    title: string;
    status: number;
    detail: string;
    instance?: string;
  };
}

// ─── Pagination ──────────────────────────────────────────────
export interface PaginationParams {
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

// ─── Projects ────────────────────────────────────────────────
export type ProjectStatus =
  | 'draft'
  | 'active'
  | 'in_progress'
  | 'on_hold'
  | 'completed'
  | 'cancelled';

export interface Project {
  id: string;
  tenant_id: string;
  customer_id: string;
  customer_name?: string;
  name: string;
  sf_opportunity_id?: string;
  status: ProjectStatus;
  start_date?: string;
  target_completion_date?: string;
  total_vehicles: number;
  completed_vehicles: number;
  total_tasks: number;
  completed_tasks: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ─── Vehicles ────────────────────────────────────────────────
export type VehicleStatus =
  | 'pending'
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'on_hold'
  | 'cancelled'
  | 'not_enrolled';

export interface Vehicle {
  id: string;
  project_id?: string;
  customer_id?: string;
  vin: string;
  fleet_number?: string;
  year?: number;
  make?: string;
  model?: string;
  color?: string;
  location_address?: string;
  location_city?: string;
  location_state?: string;
  location_zip?: string;
  location_contact_name?: string;
  location_contact_phone?: string;
  uninstall_required?: boolean;
  notes?: string;
  status: VehicleStatus;
  created_at: string;
  updated_at: string;
}

// ─── Tasks ───────────────────────────────────────────────────
export type TaskType = 'install' | 'uninstall';
export type TaskStatus =
  | 'pending'
  | 'assigned'
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'no_show';

export interface Task {
  id: string;
  project_id: string;
  vehicle_id: string;
  vehicle_vin?: string;
  vehicle_make?: string;
  vehicle_model?: string;
  vehicle_year?: number;
  vendor_assignment_id?: string;
  vendor_name?: string;
  technician_id?: string;
  technician_name?: string;
  type: TaskType;
  device_type_code: string;
  device_serial?: string;
  status: TaskStatus;
  scheduled_date?: string;
  completed_at?: string;
  completed_by_name?: string;
  device_working_status?: 'working' | 'not_working' | 'unknown';
  no_show_reason?: string;
  no_show_reason_details?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ─── Vendors ─────────────────────────────────────────────────
export interface Vendor {
  id: string;
  tenant_id: string;
  name: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string;
  region?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface VendorPricing {
  id: string;
  vendor_id: string;
  device_type_code: string;
  install_cost_cents: number;
  uninstall_cost_cents: number;
  no_show_cost_cents: number;
  effective_from: string;
  effective_to?: string;
  created_at: string;
}

// ─── Technicians ─────────────────────────────────────────────
export interface Technician {
  id: string;
  tenant_id: string;
  vendor_id?: string;
  user_id?: string;
  name: string;
  email?: string;
  phone?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ─── Billing ─────────────────────────────────────────────────
export type BillingStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'synced';

export interface BillingSummary {
  id: string;
  project_id: string;
  vendor_id: string;
  project_name?: string;
  vendor_name?: string;
  period_start: string;
  period_end: string;
  install_count: number;
  uninstall_count: number;
  no_show_count: number;
  install_cost_cents: number;
  uninstall_cost_cents: number;
  no_show_cost_cents: number;
  total_amount_cents: number;
  status: BillingStatus;
  coupa_invoice_id?: string;
  coupa_po_number?: string;
  submitted_at?: string;
  approved_at?: string;
  created_at: string;
  updated_at: string;
}

// ─── Audit ───────────────────────────────────────────────────
export interface AuditLog {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  actor_id?: string;
  actor_email?: string;
  module: string;
  changes?: Record<string, { old: unknown; new: unknown }>;
  metadata?: Record<string, unknown>;
  ip_address?: string;
  created_at: string;
}

// ─── Messaging ───────────────────────────────────────────────
export interface Message {
  id: string;
  project_id: string;
  sender_id: string;
  sender_name?: string;
  sender_type: 'internal' | 'vendor' | 'customer';
  body: string;
  is_read: boolean;
  created_at: string;
}

// ─── Device Pool ─────────────────────────────────────────────
export type DevicePoolStatus = 'available' | 'reserved' | 'installed' | 'returned' | 'defective';

export interface DevicePoolItem {
  id: string;
  project_id: string;
  device_type_code: string;
  device_serial: string;
  status: DevicePoolStatus;
  created_at: string;
  updated_at: string;
}

// ─── Dashboard Stats ─────────────────────────────────────────
export interface DashboardStats {
  active_projects: number;
  total_vehicles: number;
  tasks_completed_today: number;
  pending_billing: number;
  completion_rate: number;
  projects_by_status: Record<ProjectStatus, number>;
  tasks_by_status: Record<TaskStatus, number>;
  recent_completions: Task[];
}
