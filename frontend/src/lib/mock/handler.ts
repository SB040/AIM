/**
 * Mock API handler — intercepts /api/v1/* requests in demo mode.
 * Returns seed data shaped as ApiResponse<T>.
 */
import type { ApiResponse } from '@/types';
import {
  demoUsers,
  projects,
  vehicles,
  unassignedVehicles,
  tasks,
  vendors,
  vendorPricing,
  technicians,
  billingSummaries,
  auditLogs,
  messages,
  devicePool,
  dashboardStats,
  rbacRoles,
  rbacPermissions,
  adminUsers,
} from './seed-data';

// ─── Helpers ─────────────────────────────────────────────────

function wrap<T>(data: T, meta?: ApiResponse<T>['meta']): ApiResponse<T> {
  return { data, meta };
}

function paginate<T>(items: T[], params: URLSearchParams): ApiResponse<T[]> {
  const page = parseInt(params.get('page') ?? '1', 10);
  const limit = parseInt(params.get('limit') ?? '25', 10);
  const search = params.get('search')?.toLowerCase();
  const status = params.get('status');

  let filtered = items;

  if (search) {
    filtered = filtered.filter((item) =>
      JSON.stringify(item).toLowerCase().includes(search),
    );
  }

  if (status) {
    filtered = filtered.filter(
      (item) => (item as Record<string, unknown>).status === status,
    );
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const sliced = filtered.slice(start, start + limit);

  return {
    data: sliced,
    meta: { page, limit, total, total_pages: totalPages },
  };
}

function getIdParam(path: string, prefix: string): string | null {
  // Match patterns like /projects/prj-0001 or /vendors/vnd-0001
  const regex = new RegExp(`/${prefix}/([^/]+)`);
  const match = path.match(regex);
  return match ? match[1] : null;
}

// ─── Route Matching ──────────────────────────────────────────

type MockRoute = {
  pattern: RegExp;
  method?: string;
  handler: (path: string, params: URLSearchParams, body?: unknown) => ApiResponse<unknown> | null;
};

const demoUser = () => {
  if (typeof window !== 'undefined') {
    const pathname = window.location.pathname;
    if (pathname.startsWith('/vendor')) return demoUsers.vendor;
    if (pathname.startsWith('/portal')) return demoUsers.customer;
    // Check stored persona for internal portal
    const persona = window.localStorage.getItem('demo_persona');
    if (persona === 'admin' && demoUsers.admin) return demoUsers.admin;
  }
  return demoUsers.internal;
};

const routes: MockRoute[] = [
  // ─── Auth ────────────────────────────────────────────────
  {
    pattern: /^\/auth\/me$/,
    handler: () => wrap(demoUser()),
  },

  // ─── Dashboard Stats ────────────────────────────────────
  {
    pattern: /^\/dashboard\/stats$/,
    handler: () => wrap(dashboardStats),
  },

  // ─── Projects ───────────────────────────────────────────
  {
    pattern: /^\/projects$/,
    method: 'GET',
    handler: (_p, params) => paginate(projects, params),
  },
  {
    pattern: /^\/projects\/[^/]+$/,
    method: 'GET',
    handler: (path) => {
      const projectId = getIdParam(path, 'projects');
      const project = projects.find((p) => p.id === projectId);
      return project ? wrap(project) : null;
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/status$/,
    method: 'PATCH',
    handler: (path, _params, body) => {
      const projectId = getIdParam(path, 'projects');
      const project = projects.find((p) => p.id === projectId);
      if (!project) return null;
      const updated = { ...project, status: (body as Record<string, string>)?.status ?? project.status };
      return wrap(updated);
    },
  },
  {
    pattern: /^\/projects$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as Record<string, string>;
      return wrap({
        id: `prj-${Date.now()}`,
        tenant_id: 't-motive-demo-001',
        customer_id: payload.customer_id ?? '',
        name: payload.name ?? 'New Project',
        status: 'draft' as const,
        total_vehicles: 0,
        completed_vehicles: 0,
        total_tasks: 0,
        completed_tasks: 0,
        start_date: payload.start_date,
        target_completion_date: payload.target_completion_date,
        notes: payload.notes,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/vehicles$/,
    handler: (path, params) => {
      const projectId = getIdParam(path, 'projects');
      const projectVehicles = vehicles.filter((v) => v.project_id === projectId);
      return paginate(projectVehicles, params);
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/tasks$/,
    handler: (path, params) => {
      const projectId = getIdParam(path, 'projects');
      const projectTasks = tasks.filter((t) => t.project_id === projectId);
      return paginate(projectTasks, params);
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/assignments$/,
    handler: (path) => {
      const projectId = getIdParam(path, 'projects');
      // Synthesize vendor assignments from tasks
      const vendorIds = [...new Set(tasks.filter((t) => t.project_id === projectId).map((t) => t.vendor_assignment_id))];
      const assignments = vendorIds.filter(Boolean).map((vaId, i) => ({
        id: vaId,
        project_id: projectId,
        vendor_id: vendors[i % vendors.length].id,
        vendor_name: vendors[i % vendors.length].name,
        assigned_at: '2025-01-20T10:00:00Z',
      }));
      return wrap(assignments);
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/timeline$/,
    handler: (path) => {
      const projectId = getIdParam(path, 'projects');
      // Return all audit logs related to this project (or just recent activity)
      const timeline = auditLogs.filter(
        (l) => l.entity_id === projectId || l.entity_type === 'task' || l.entity_type === 'vehicle',
      ).slice(0, 10);
      return wrap(timeline);
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/billing$/,
    handler: (path) => {
      const projectId = getIdParam(path, 'projects');
      return wrap(billingSummaries.filter((b) => b.project_id === projectId));
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/messages$/,
    method: 'GET',
    handler: (path) => {
      const projectId = getIdParam(path, 'projects');
      return wrap(messages.filter((m) => m.project_id === projectId));
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/messages$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as Record<string, string>;
      const user = demoUser();
      return wrap({
        id: `msg-${Date.now()}`,
        project_id: 'prj-0001',
        sender_id: user.id,
        sender_name: user.name,
        sender_type: user.user_type,
        body: payload.body ?? '',
        is_read: false,
        created_at: new Date().toISOString(),
      });
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/vehicles\/upload$/,
    method: 'POST',
    handler: () => wrap({ imported: 5, errors: [] }),
  },

  // ─── Vehicles ───────────────────────────────────────────
  {
    pattern: /^\/vehicles$/,
    method: 'GET',
    handler: (_p, params) => paginate(vehicles, params),
  },
  {
    pattern: /^\/vehicles\/[^/]+$/,
    method: 'GET',
    handler: (path) => {
      const vehicleId = getIdParam(path, 'vehicles');
      const vehicle = vehicles.find((v) => v.id === vehicleId);
      return vehicle ? wrap(vehicle) : null;
    },
  },
  {
    pattern: /^\/vehicles\/[^/]+\/tasks$/,
    handler: (path) => {
      const vehicleId = getIdParam(path, 'vehicles');
      return wrap(tasks.filter((t) => t.vehicle_id === vehicleId));
    },
  },
  {
    pattern: /^\/vehicles\/[^/]+\/devices$/,
    handler: (path) => {
      const vehicleId = getIdParam(path, 'vehicles');
      const vehicleTasks = tasks.filter((t) => t.vehicle_id === vehicleId && t.status === 'completed');
      const devices = vehicleTasks.map((t) => ({
        id: `dev-${t.id}`,
        device_type_code: t.device_type_code,
        device_serial: t.device_serial ?? 'N/A',
        installed_at: t.completed_at,
        status: 'installed' as const,
      }));
      return wrap(devices);
    },
  },

  // ─── Tasks ──────────────────────────────────────────────
  {
    pattern: /^\/tasks$/,
    method: 'GET',
    handler: (_p, params) => paginate(tasks, params),
  },
  {
    pattern: /^\/tasks\/[^/]+\/complete$/,
    method: 'POST',
    handler: (path) => {
      const taskId = getIdParam(path, 'tasks');
      const task = tasks.find((t) => t.id === taskId);
      return task ? wrap({ ...task, status: 'completed', completed_at: new Date().toISOString() }) : null;
    },
  },
  {
    pattern: /^\/tasks\/[^/]+\/no-show$/,
    method: 'POST',
    handler: (path, _params, body) => {
      const taskId = getIdParam(path, 'tasks');
      const task = tasks.find((t) => t.id === taskId);
      const payload = body as { reason_category?: string; reason_details?: string };
      const category = payload.reason_category ?? '';
      const details = payload.reason_details ?? '';
      return task
        ? wrap({ ...task, status: 'no_show' as const, no_show_reason: category, no_show_reason_details: details })
        : null;
    },
  },

  {
    pattern: /^\/tasks\/[^/]+\/assign$/,
    method: 'PATCH',
    handler: (path, _params, body) => {
      const taskId = getIdParam(path, 'tasks');
      const task = tasks.find((t) => t.id === taskId);
      const payload = body as { vendor_id?: string; technician_id?: string };
      if (!task) return null;
      const vendor = vendors.find((v) => v.id === payload.vendor_id);
      const tech = technicians.find((t) => t.id === payload.technician_id);
      return wrap({
        ...task,
        vendor_name: vendor?.name ?? task.vendor_name,
        technician_id: payload.technician_id ?? task.technician_id,
        technician_name: tech?.name ?? task.technician_name,
        status: 'assigned' as const,
      });
    },
  },
  {
    pattern: /^\/tasks\/bulk-assign$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as { task_ids: string[]; vendor_id?: string; technician_id?: string };
      return wrap({ updated: payload.task_ids?.length ?? 0 });
    },
  },

  // ─── Vendors ────────────────────────────────────────────
  {
    pattern: /^\/vendors$/,
    method: 'GET',
    handler: (_p, params) => paginate(vendors, params),
  },
  {
    pattern: /^\/vendors$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as Record<string, string>;
      return wrap({
        id: `vnd-${Date.now()}`,
        tenant_id: 't-motive-demo-001',
        name: payload.name,
        contact_name: payload.contact_name,
        contact_email: payload.contact_email,
        contact_phone: payload.contact_phone,
        region: payload.region,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    },
  },
  {
    pattern: /^\/vendors\/[^/]+$/,
    method: 'GET',
    handler: (path) => {
      const vendorId = getIdParam(path, 'vendors');
      const vendor = vendors.find((v) => v.id === vendorId);
      return vendor ? wrap(vendor) : null;
    },
  },
  {
    pattern: /^\/vendors\/[^/]+\/technicians$/,
    method: 'GET',
    handler: (path) => {
      const vendorId = getIdParam(path, 'vendors');
      return wrap(technicians.filter((t) => t.vendor_id === vendorId));
    },
  },
  {
    pattern: /^\/vendors\/[^/]+\/pricing$/,
    method: 'GET',
    handler: (path) => {
      const vendorId = getIdParam(path, 'vendors');
      return wrap(vendorPricing.filter((p) => p.vendor_id === vendorId));
    },
  },
  {
    pattern: /^\/vendors\/[^/]+\/pricing$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      return wrap({ id: `vp-${Date.now()}`, ...(body as object), created_at: new Date().toISOString() });
    },
  },

  // ─── Technicians ────────────────────────────────────────
  {
    pattern: /^\/technicians$/,
    method: 'GET',
    handler: (_p, params) => paginate(technicians, params),
  },
  {
    pattern: /^\/technicians$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as Record<string, string>;
      return wrap({
        id: `tech-${Date.now()}`,
        tenant_id: 't-motive-demo-001',
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        vendor_id: payload.vendor_id || undefined,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    },
  },
  {
    pattern: /^\/technicians\/[^/]+\/schedule$/,
    handler: (path) => {
      const techId = getIdParam(path, 'technicians');
      const techTasks = tasks.filter((t) => t.technician_id === techId && t.status !== 'completed' && t.status !== 'cancelled');
      return wrap(techTasks);
    },
  },

  // ─── Billing ────────────────────────────────────────────
  {
    pattern: /^\/billing$/,
    method: 'GET',
    handler: (_p, params) => paginate(billingSummaries, params),
  },
  {
    pattern: /^\/billing\/[^/]+\/line-items$/,
    handler: (path) => {
      const billingId = getIdParam(path, 'billing');
      const bill = billingSummaries.find((b) => b.id === billingId);
      if (!bill) return wrap([]);
      // Synthesize line items
      const items = Array.from({ length: bill.install_count }, (_, i) => ({
        id: `li-${billingId}-${i + 1}`,
        billing_summary_id: billingId,
        task_id: tasks[i % tasks.length]?.id,
        vehicle_vin: tasks[i % tasks.length]?.vehicle_vin,
        type: 'install',
        device_type_code: 'ELD-400',
        amount_cents: bill.install_cost_cents / bill.install_count,
        completed_at: `2025-${bill.period_start.slice(5, 7)}-${String(i + 1).padStart(2, '0')}T14:00:00Z`,
      }));
      return wrap(items);
    },
  },
  {
    pattern: /^\/billing\/[^/]+\/submit$/,
    method: 'PATCH',
    handler: (path) => {
      const billingId = getIdParam(path, 'billing');
      const bill = billingSummaries.find((b) => b.id === billingId);
      return bill ? wrap({ ...bill, status: 'submitted', submitted_at: new Date().toISOString() }) : null;
    },
  },
  {
    pattern: /^\/billing\/[^/]+\/approve$/,
    method: 'PATCH',
    handler: (path) => {
      const billingId = getIdParam(path, 'billing');
      const bill = billingSummaries.find((b) => b.id === billingId);
      return bill ? wrap({ ...bill, status: 'approved', approved_at: new Date().toISOString() }) : null;
    },
  },
  {
    pattern: /^\/billing\/[^/]+\/reject$/,
    method: 'PATCH',
    handler: (path) => {
      const billingId = getIdParam(path, 'billing');
      const bill = billingSummaries.find((b) => b.id === billingId);
      return bill ? wrap({ ...bill, status: 'rejected' }) : null;
    },
  },

  {
    pattern: /^\/billing\/generate$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as Record<string, string>;
      const vendor = vendors.find((v) => v.id === payload.vendor_id);
      const projectTasks = tasks.filter((t) => t.project_id === payload.project_id && t.vendor_name === vendor?.name);
      const completedTasks = projectTasks.filter((t) => t.status === 'completed');
      const failedTasks = projectTasks.filter((t) => t.status === 'no_show');
      const uninstallTasks = completedTasks.filter((t) => t.type === 'uninstall');
      const installTasks = completedTasks.filter((t) => t.type === 'install');

      // Calculate costs from vendor pricing
      const pricing = vendorPricing.filter((p) => p.vendor_id === payload.vendor_id);
      let installCostCents = 0;
      let uninstallCostCents = 0;
      let noShowCostCents = 0;

      const lineItems: Array<{
        id: string; type: string; device_type_code: string;
        vehicle_vin: string; amount_cents: number; task_id: string;
      }> = [];

      installTasks.forEach((t, i) => {
        const price = pricing.find((p) => p.device_type_code === t.device_type_code);
        const cost = price?.install_cost_cents ?? 7500;
        installCostCents += cost;
        lineItems.push({
          id: `li-${i}`, type: 'install', device_type_code: t.device_type_code,
          vehicle_vin: t.vehicle_vin ?? '', amount_cents: cost, task_id: t.id,
        });
      });
      uninstallTasks.forEach((t, i) => {
        const price = pricing.find((p) => p.device_type_code === t.device_type_code);
        const cost = price?.uninstall_cost_cents ?? 4500;
        uninstallCostCents += cost;
        lineItems.push({
          id: `li-u-${i}`, type: 'uninstall', device_type_code: t.device_type_code,
          vehicle_vin: t.vehicle_vin ?? '', amount_cents: cost, task_id: t.id,
        });
      });
      failedTasks.forEach((t, i) => {
        const price = pricing.find((p) => p.device_type_code === t.device_type_code);
        const cost = price?.no_show_cost_cents ?? 2500;
        noShowCostCents += cost;
        lineItems.push({
          id: `li-ns-${i}`, type: 'no_show', device_type_code: t.device_type_code,
          vehicle_vin: t.vehicle_vin ?? '', amount_cents: cost, task_id: t.id,
        });
      });

      return wrap({
        id: `bill-${Date.now()}`,
        project_id: payload.project_id,
        vendor_id: payload.vendor_id,
        vendor_name: vendor?.name ?? 'Unknown',
        period_start: payload.period_start,
        period_end: payload.period_end,
        install_count: installTasks.length,
        uninstall_count: uninstallTasks.length,
        no_show_count: failedTasks.length,
        install_cost_cents: installCostCents,
        uninstall_cost_cents: uninstallCostCents,
        no_show_cost_cents: noShowCostCents,
        total_amount_cents: installCostCents + uninstallCostCents + noShowCostCents,
        status: 'draft',
        coupa_po_number: `PO-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`,
        line_items: lineItems,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    },
  },

  // ─── Coupa ──────────────────────────────────────────────
  {
    pattern: /^\/coupa\/push\/[^/]+$/,
    method: 'POST',
    handler: () => wrap({ synced: true, coupa_invoice_id: `INV-${Date.now()}` }),
  },

  // ─── Audit ──────────────────────────────────────────────
  {
    pattern: /^\/audit$/,
    method: 'GET',
    handler: (_p, params) => paginate(auditLogs, params),
  },

  // ─── RBAC ───────────────────────────────────────────────
  {
    pattern: /^\/rbac\/roles$/,
    method: 'GET',
    handler: () => wrap(rbacRoles),
  },
  {
    pattern: /^\/rbac\/permissions$/,
    handler: () => wrap(rbacPermissions),
  },
  {
    pattern: /^\/rbac\/roles\/[^/]+\/permissions$/,
    method: 'PUT',
    handler: () => wrap({ success: true }),
  },
  {
    pattern: /^\/rbac\/roles$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as Record<string, string>;
      return wrap({ id: `role-${Date.now()}`, name: payload.name, description: payload.description, is_system: false, permissions: [] });
    },
  },

  // ─── Users ──────────────────────────────────────────────
  {
    pattern: /^\/users$/,
    method: 'GET',
    handler: (_p, params) => paginate(adminUsers, params),
  },
  {
    pattern: /^\/users\/[^/]+\/roles$/,
    method: 'PUT',
    handler: () => wrap({ success: true }),
  },

  // ─── Vendor Portal ─────────────────────────────────────
  {
    pattern: /^\/vendor\/projects$/,
    handler: (_p, params) => {
      const vendorProjects = projects.filter((p) => p.status !== 'cancelled' && p.status !== 'draft');
      return paginate(vendorProjects, params);
    },
  },
  {
    pattern: /^\/vendor\/tasks$/,
    handler: (_p, params) => paginate(tasks.filter((t) => t.vendor_name === 'FleetInstalls Pro'), params),
  },
  {
    pattern: /^\/vendor\/technicians$/,
    method: 'GET',
    handler: (_p, params) => paginate(technicians.filter((t) => t.vendor_id === 'vnd-0001'), params),
  },
  {
    pattern: /^\/vendor\/technicians$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as Record<string, string>;
      return wrap({
        id: `tech-${Date.now()}`,
        tenant_id: 't-motive-demo-001',
        vendor_id: 'vnd-0001',
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    },
  },
  {
    pattern: /^\/vendor\/billing$/,
    handler: (_p, params) => paginate(billingSummaries.filter((b) => b.vendor_id === 'vnd-0001'), params),
  },
  {
    pattern: /^\/vendor\/pricing$/,
    method: 'GET',
    handler: () => wrap(vendorPricing.filter((p) => p.vendor_id === 'vnd-0001')),
  },
  {
    pattern: /^\/vendor\/schedule\/upload$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as { project_id?: string; file_name?: string };
      const projectTasks = payload.project_id
        ? tasks.filter((t) => t.project_id === payload.project_id && t.vendor_name === 'FleetInstalls Pro')
        : tasks.filter((t) => t.vendor_name === 'FleetInstalls Pro');
      const importCount = Math.min(projectTasks.length, 12);
      return wrap({
        imported: importCount,
        skipped: 0,
        errors: [],
        message: `${importCount} task schedules imported successfully. Technician assignments and dates are now visible to the Project Manager.`,
      });
    },
  },
  {
    pattern: /^\/vendor\/tasks\/bulk-assign-tech$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as { task_ids: string[]; technician_id: string };
      return wrap({ updated: payload.task_ids?.length ?? 0 });
    },
  },

  // ─── Customer Portal ───────────────────────────────────
  {
    pattern: /^\/portal\/overview$/,
    handler: () => {
      const customerProjects = projects.filter((p) => p.customer_id === 'cust-0001');
      return wrap({
        total_projects: customerProjects.length,
        total_vehicles: customerProjects.reduce((s, p) => s + p.total_vehicles, 0),
        completed_tasks: customerProjects.reduce((s, p) => s + p.completed_tasks, 0),
        completion_rate: 65,
        projects: customerProjects,
      });
    },
  },
  {
    pattern: /^\/portal\/fleet-summary$/,
    handler: () => {
      const enrolled = vehicles.filter((v) => v.customer_id === 'cust-0001').length;
      const notEnrolled = unassignedVehicles.length;
      return wrap({ total_fleet: 1000, enrolled: 300, not_enrolled: 700, seed_enrolled: enrolled, seed_not_enrolled: notEnrolled });
    },
  },
  {
    pattern: /^\/portal\/vehicles$/,
    handler: (_p, params) => {
      const customerProjectIds = projects.filter((p) => p.customer_id === 'cust-0001').map((p) => p.id);
      const enrolledVehicles = vehicles.filter((v) => customerProjectIds.includes(v.project_id ?? ''));
      const allFleet = [...enrolledVehicles, ...unassignedVehicles];

      const enrolled = params.get('enrolled');
      const subset = enrolled === 'true' ? enrolledVehicles
        : enrolled === 'false' ? unassignedVehicles
        : allFleet;

      return paginate(subset, params);
    },
  },
  {
    pattern: /^\/portal\/vehicles\/[^/]+\/devices$/,
    handler: (path) => {
      const vehicleId = path.split('/')[3];
      const vehicleTasks = tasks.filter((t) => t.vehicle_id === vehicleId && t.status === 'completed');
      return wrap(vehicleTasks.map((t) => ({
        id: `dev-${t.id}`,
        device_type_code: t.device_type_code,
        device_serial: t.device_serial ?? 'N/A',
        installed_at: t.completed_at,
        status: 'installed',
      })));
    },
  },
  {
    pattern: /^\/portal\/vendors$/,
    handler: () => wrap(vendors.filter((v) => v.is_active).slice(0, 3)),
  },
  {
    pattern: /^\/portal\/location-requests$/,
    method: 'GET',
    handler: (_p, params) => {
      const locationRequests = [
        { id: 'lr-001', vehicle_id: 'veh-0010', vehicle_vin: vehicles[9]?.vin ?? 'N/A', new_address: '500 Desert Rd', new_city: 'Tucson', new_state: 'AZ', new_zip: '85701', reason: 'Vehicle reassigned to Tucson depot', status: 'approved' as const, created_at: '2025-03-25T16:00:00Z', resolved_at: '2025-03-26T09:00:00Z' },
        { id: 'lr-002', vehicle_id: 'veh-0015', vehicle_vin: vehicles[14]?.vin ?? 'N/A', new_address: '200 Bay Pkwy', new_city: 'San Jose', new_state: 'CA', new_zip: '95110', reason: 'Driver relocation', status: 'pending' as const, created_at: '2025-03-28T10:00:00Z' },
        { id: 'lr-003', vehicle_id: 'veh-0003', vehicle_vin: vehicles[2]?.vin ?? 'N/A', new_address: '100 Main St', new_city: 'Reno', new_state: 'NV', new_zip: '89501', reason: 'Seasonal route change', status: 'rejected' as const, created_at: '2025-03-20T14:00:00Z', resolved_at: '2025-03-21T11:00:00Z' },
      ];
      return paginate(locationRequests, params);
    },
  },
  {
    pattern: /^\/portal\/location-requests$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as Record<string, string>;
      return wrap({
        id: `lr-${Date.now()}`,
        ...payload,
        vehicle_vin: vehicles.find((v) => v.id === payload.vehicle_id)?.vin ?? 'N/A',
        status: 'pending',
        created_at: new Date().toISOString(),
      });
    },
  },

  // ─── Portal Projects ──────────────────────────────────────
  {
    pattern: /^\/portal\/projects$/,
    method: 'GET',
    handler: (_p, params) => {
      const customerProjects = projects.filter((p) => p.customer_id === 'cust-0001');
      return paginate(customerProjects, params);
    },
  },

  // ─── Portal Service Requests ──────────────────────────────
  {
    pattern: /^\/portal\/service-requests$/,
    method: 'GET',
    handler: (_p, params) => {
      const serviceRequests = [
        { id: 'sr-001', vehicle_id: 'veh-0005', vehicle_vin: vehicles[4]?.vin ?? 'N/A', type: 'faulty_device', description: 'ELD-400 showing intermittent connection loss since last install', priority: 'high', status: 'open', created_at: '2025-03-27T14:00:00Z' },
        { id: 'sr-002', vehicle_id: 'veh-0012', vehicle_vin: vehicles[11]?.vin ?? 'N/A', type: 'device_not_working', description: 'GPS-200 not reporting location data for 48 hours', priority: 'critical', status: 'in_progress', created_at: '2025-03-26T09:00:00Z' },
        { id: 'sr-003', vehicle_id: 'veh-0008', vehicle_vin: vehicles[7]?.vin ?? 'N/A', type: 'improper_install', description: 'Dashboard camera mounted too low, obstructing driver view', priority: 'medium', status: 'resolved', created_at: '2025-03-20T11:00:00Z', resolved_at: '2025-03-22T16:00:00Z' },
      ];
      return paginate(serviceRequests, params);
    },
  },
  {
    pattern: /^\/portal\/service-requests$/,
    method: 'POST',
    handler: (_p, _params, body) => {
      const payload = body as Record<string, string>;
      return wrap({
        id: `sr-${Date.now()}`,
        ...payload,
        vehicle_vin: vehicles.find((v) => v.id === payload.vehicle_id)?.vin ?? 'N/A',
        status: 'open',
        created_at: new Date().toISOString(),
      });
    },
  },

  // ─── Messages ──────────────────────────────────────────────
  {
    pattern: /^\/messages\/[^/]+\/read$/,
    method: 'PATCH',
    handler: (path) => {
      const msgId = getIdParam(path, 'messages');
      const msg = messages.find((m) => m.id === msgId);
      if (msg) msg.is_read = true;
      return wrap({ success: true });
    },
  },
  {
    pattern: /^\/projects\/[^/]+\/messages\/mark-read$/,
    method: 'PATCH',
    handler: (path) => {
      const projectId = getIdParam(path, 'projects');
      messages.forEach((m) => {
        if (m.project_id === projectId) m.is_read = true;
      });
      return wrap({ updated: messages.filter((m) => m.project_id === projectId).length });
    },
  },

  // ─── Messages (all conversations) ─────────────────────────
  {
    pattern: /^\/messages\/conversations$/,
    method: 'GET',
    handler: () => {
      // Group messages by project and return conversation summaries
      const projectIds = [...new Set(messages.map((m) => m.project_id))];
      const conversations = projectIds.map((pid) => {
        const projectMsgs = messages.filter((m) => m.project_id === pid);
        const project = projects.find((p) => p.id === pid);
        const lastMsg = projectMsgs[projectMsgs.length - 1];
        const unread = projectMsgs.filter((m) => !m.is_read).length;
        return {
          project_id: pid,
          project_name: project?.name ?? 'Unknown Project',
          customer_name: project?.customer_name,
          last_message: lastMsg?.body ?? '',
          last_message_at: lastMsg?.created_at ?? '',
          last_sender_name: lastMsg?.sender_name ?? '',
          last_sender_type: lastMsg?.sender_type ?? 'internal',
          unread_count: unread,
          message_count: projectMsgs.length,
        };
      }).sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));
      return wrap(conversations);
    },
  },
];

// ─── Public API ──────────────────────────────────────────────

/**
 * Attempt to handle an API request with mock data.
 * Returns null if no matching route is found.
 */
export function handleMockRequest(
  method: string,
  path: string,
  params: URLSearchParams,
  body?: unknown,
): ApiResponse<unknown> | null {
  // Strip /api/v1 prefix
  const cleanPath = path.replace(/^\/api\/v1/, '');

  for (const route of routes) {
    if (!route.pattern.test(cleanPath)) continue;
    if (route.method && route.method !== method.toUpperCase()) continue;

    const result = route.handler(cleanPath, params, body);
    if (result !== null) return result;
  }

  // Fallback: return empty for unmatched GETs
  if (method === 'GET') {
    console.warn(`[Mock] No handler for GET ${cleanPath}, returning empty`);
    return { data: [] as unknown };
  }

  console.warn(`[Mock] No handler for ${method} ${cleanPath}`);
  return { data: null as unknown };
}
