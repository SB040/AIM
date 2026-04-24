/**
 * Seed data for demo mode — realistic data matching all TypeScript interfaces.
 * Enable with NEXT_PUBLIC_DEMO_MODE=true in .env.local
 */
import type {
  SessionUser,
  Project,
  Vehicle,
  Task,
  Vendor,
  Technician,
  BillingSummary,
  AuditLog,
  Message,
  DevicePoolItem,
  DashboardStats,
  VendorPricing,
} from '@/types';

// ─── Tenant & IDs ────────────────────────────────────────────
const TENANT = 't-motive-demo-001';

function id(prefix: string, n: number) {
  return `${prefix}-${String(n).padStart(4, '0')}`;
}

// ─── Demo Users ──────────────────────────────────────────────
export const demoUsers: Record<string, SessionUser> = {
  internal: {
    id: id('usr', 2),
    email: 'sarah.j@motive-demo.com',
    name: 'Sarah Johnson',
    tenant_id: TENANT,
    user_type: 'internal',
    roles: ['project_manager'],
    permissions: [
      'projects.view', 'projects.create', 'projects.edit',
      'vehicles.view', 'vehicles.create', 'vehicles.edit',
      'tasks.view', 'tasks.create', 'tasks.assign',
      'vendors.view',
      'technicians.view',
      'billing.view', 'billing.submit',
      'audit.view',
    ],
  },
  admin: {
    id: id('usr', 1),
    email: 'ops@motive-demo.com',
    name: 'Alex Rivera',
    tenant_id: TENANT,
    user_type: 'internal',
    roles: ['super_admin'],
    permissions: [
      'projects.view', 'projects.create', 'projects.edit', 'projects.delete',
      'vehicles.view', 'vehicles.create', 'vehicles.edit',
      'tasks.view', 'tasks.create', 'tasks.assign', 'tasks.complete',
      'vendors.view', 'vendors.create', 'vendors.edit',
      'technicians.view', 'technicians.create',
      'billing.view', 'billing.submit', 'billing.approve',
      'audit.view', 'audit.export',
      'admin.users', 'admin.rbac', 'admin.settings',
      'coupa.sync',
    ],
  },
  vendor: {
    id: id('usr', 10),
    email: 'manager@fleetinstalls.com',
    name: 'Jordan Patel',
    tenant_id: TENANT,
    user_type: 'vendor',
    roles: ['vendor_admin'],
    permissions: [
      'vendor.projects.view', 'vendor.tasks.view', 'vendor.tasks.complete',
      'vendor.technicians.view', 'vendor.technicians.create',
      'vendor.billing.view', 'vendor.schedule.view',
    ],
    vendor_id: id('vnd', 1),
  },
  customer: {
    id: id('usr', 20),
    email: 'fleet@acmelogistics.com',
    name: 'Sam Chen',
    tenant_id: TENANT,
    user_type: 'customer',
    roles: ['customer_admin'],
    permissions: [
      'portal.overview', 'portal.vehicles.view', 'portal.vendors.view',
      'portal.locations.view', 'portal.messages.view',
    ],
    customer_id: id('cust', 1),
  },
};

// ─── Customers ───────────────────────────────────────────────
const customers = [
  { id: id('cust', 1), name: 'Acme Logistics' },
  { id: id('cust', 2), name: 'Summit Transport' },
  { id: id('cust', 3), name: 'Pacific Freight Co.' },
];

// ─── Vendors ─────────────────────────────────────────────────
export const vendors: Vendor[] = [
  { id: id('vnd', 1), tenant_id: TENANT, name: 'FleetInstalls Pro', contact_name: 'Jordan Patel', contact_email: 'jordan@fleetinstalls.com', contact_phone: '(415) 555-0101', region: 'West', is_active: true, created_at: '2024-11-15T10:00:00Z', updated_at: '2025-01-10T08:00:00Z' },
  { id: id('vnd', 2), tenant_id: TENANT, name: 'TelematicsTech', contact_name: 'Maria Santos', contact_email: 'maria@telematicstech.com', contact_phone: '(312) 555-0202', region: 'Midwest', is_active: true, created_at: '2024-12-01T10:00:00Z', updated_at: '2025-02-05T08:00:00Z' },
  { id: id('vnd', 3), tenant_id: TENANT, name: 'DriveLink Solutions', contact_name: 'Raj Gupta', contact_email: 'raj@drivelink.io', contact_phone: '(214) 555-0303', region: 'South', is_active: true, created_at: '2025-01-10T10:00:00Z', updated_at: '2025-03-01T08:00:00Z' },
  { id: id('vnd', 4), tenant_id: TENANT, name: 'Northeast Mobile Installs', contact_name: 'Lisa Tran', contact_email: 'lisa@nemi.com', contact_phone: '(617) 555-0404', region: 'Northeast', is_active: false, created_at: '2024-09-01T10:00:00Z', updated_at: '2025-01-20T08:00:00Z' },
  { id: id('vnd', 5), tenant_id: TENANT, name: 'Cascade Fleet Services', contact_name: 'Mike Johnson', contact_email: 'mike@cascadefleet.com', contact_phone: '(503) 555-0505', region: 'Northwest', is_active: true, created_at: '2025-02-01T10:00:00Z', updated_at: '2025-03-15T08:00:00Z' },
  { id: id('vnd', 6), tenant_id: TENANT, name: 'Motive Internal Installations', contact_name: 'Sarah Johnson', contact_email: 'installations@motive.com', contact_phone: '(555) 555-0600', region: 'National', is_active: true, created_at: '2024-06-01T10:00:00Z', updated_at: '2025-03-01T08:00:00Z' },
];

// ─── Vendor Pricing ──────────────────────────────────────────
export const vendorPricing: VendorPricing[] = [
  { id: id('vp', 1), vendor_id: id('vnd', 1), device_type_code: 'ELD-400', install_cost_cents: 7500, uninstall_cost_cents: 4500, no_show_cost_cents: 2500, effective_from: '2025-01-01', created_at: '2025-01-01T00:00:00Z' },
  { id: id('vp', 2), vendor_id: id('vnd', 1), device_type_code: 'GPS-200', install_cost_cents: 5000, uninstall_cost_cents: 3000, no_show_cost_cents: 2000, effective_from: '2025-01-01', created_at: '2025-01-01T00:00:00Z' },
  { id: id('vp', 3), vendor_id: id('vnd', 1), device_type_code: 'DASHCAM-X1', install_cost_cents: 9500, uninstall_cost_cents: 5500, no_show_cost_cents: 3000, effective_from: '2025-01-01', created_at: '2025-01-01T00:00:00Z' },
  { id: id('vp', 4), vendor_id: id('vnd', 2), device_type_code: 'ELD-400', install_cost_cents: 8000, uninstall_cost_cents: 5000, no_show_cost_cents: 2500, effective_from: '2025-01-01', created_at: '2025-01-01T00:00:00Z' },
  { id: id('vp', 5), vendor_id: id('vnd', 2), device_type_code: 'GPS-200', install_cost_cents: 5500, uninstall_cost_cents: 3500, no_show_cost_cents: 2000, effective_from: '2025-01-01', created_at: '2025-01-01T00:00:00Z' },
  { id: id('vp', 6), vendor_id: id('vnd', 3), device_type_code: 'ELD-400', install_cost_cents: 7000, uninstall_cost_cents: 4000, no_show_cost_cents: 2000, effective_from: '2025-01-01', created_at: '2025-01-01T00:00:00Z' },
];

// ─── Technicians ─────────────────────────────────────────────
export const technicians: Technician[] = [
  { id: id('tech', 1), tenant_id: TENANT, vendor_id: id('vnd', 1), name: 'Carlos Mendez', email: 'carlos@fleetinstalls.com', phone: '(415) 555-1001', is_active: true, created_at: '2024-12-01T10:00:00Z', updated_at: '2025-01-15T08:00:00Z' },
  { id: id('tech', 2), tenant_id: TENANT, vendor_id: id('vnd', 1), name: 'Emily Nguyen', email: 'emily@fleetinstalls.com', phone: '(415) 555-1002', is_active: true, created_at: '2024-12-15T10:00:00Z', updated_at: '2025-02-01T08:00:00Z' },
  { id: id('tech', 3), tenant_id: TENANT, vendor_id: id('vnd', 2), name: 'David Kim', email: 'david@telematicstech.com', phone: '(312) 555-1003', is_active: true, created_at: '2025-01-05T10:00:00Z', updated_at: '2025-02-20T08:00:00Z' },
  { id: id('tech', 4), tenant_id: TENANT, vendor_id: id('vnd', 2), name: 'Sarah O\'Brien', email: 'sarah@telematicstech.com', phone: '(312) 555-1004', is_active: true, created_at: '2025-01-10T10:00:00Z', updated_at: '2025-03-01T08:00:00Z' },
  { id: id('tech', 5), tenant_id: TENANT, vendor_id: id('vnd', 3), name: 'James Williams', email: 'james@drivelink.io', phone: '(214) 555-1005', is_active: true, created_at: '2025-02-01T10:00:00Z', updated_at: '2025-03-10T08:00:00Z' },
  { id: id('tech', 6), tenant_id: TENANT, vendor_id: id('vnd', 6), name: 'Priya Sharma', email: 'priya@motive.com', phone: '(555) 555-1006', is_active: true, created_at: '2024-11-01T10:00:00Z', updated_at: '2025-01-05T08:00:00Z' },
  { id: id('tech', 7), tenant_id: TENANT, vendor_id: id('vnd', 6), name: 'Marcus Johnson', email: 'marcus@motive.com', phone: '(555) 555-1007', is_active: false, created_at: '2024-10-01T10:00:00Z', updated_at: '2025-02-15T08:00:00Z' },
  { id: id('tech', 8), tenant_id: TENANT, vendor_id: id('vnd', 5), name: 'Amy Chen', email: 'amy@cascadefleet.com', phone: '(503) 555-1008', is_active: true, created_at: '2025-02-15T10:00:00Z', updated_at: '2025-03-20T08:00:00Z' },
  { id: id('tech', 9), tenant_id: TENANT, vendor_id: id('vnd', 6), name: 'Derek Ramirez', email: 'derek@motive.com', phone: '(555) 555-1009', is_active: true, created_at: '2024-08-01T10:00:00Z', updated_at: '2025-02-10T08:00:00Z' },
  { id: id('tech', 10), tenant_id: TENANT, vendor_id: id('vnd', 6), name: 'Nicole Park', email: 'nicole@motive.com', phone: '(555) 555-1010', is_active: true, created_at: '2024-09-15T10:00:00Z', updated_at: '2025-03-05T08:00:00Z' },
  { id: id('tech', 11), tenant_id: TENANT, vendor_id: id('vnd', 6), name: 'Tom Bradley', email: 'tom@motive.com', phone: '(555) 555-1011', is_active: true, created_at: '2025-01-10T10:00:00Z', updated_at: '2025-03-15T08:00:00Z' },
];

// ─── Projects ────────────────────────────────────────────────
export const projects: Project[] = [
  { id: id('prj', 1), tenant_id: TENANT, customer_id: id('cust', 1), customer_name: 'Acme Logistics', name: 'Acme Q1 ELD Rollout', sf_opportunity_id: 'SF-2025-0451', status: 'in_progress', start_date: '2025-01-15', target_completion_date: '2025-04-30', total_vehicles: 120, completed_vehicles: 78, total_tasks: 120, completed_tasks: 78, notes: 'Priority rollout for DOT compliance deadline.', created_at: '2024-12-20T10:00:00Z', updated_at: '2025-03-28T15:00:00Z' },
  { id: id('prj', 2), tenant_id: TENANT, customer_id: id('cust', 1), customer_name: 'Acme Logistics', name: 'Acme Dashcam Phase 2', sf_opportunity_id: 'SF-2025-0512', status: 'active', start_date: '2025-03-01', target_completion_date: '2025-06-30', total_vehicles: 45, completed_vehicles: 12, total_tasks: 45, completed_tasks: 12, created_at: '2025-02-15T10:00:00Z', updated_at: '2025-03-25T10:00:00Z' },
  { id: id('prj', 3), tenant_id: TENANT, customer_id: id('cust', 2), customer_name: 'Summit Transport', name: 'Summit GPS Fleet Tracking', sf_opportunity_id: 'SF-2025-0487', status: 'in_progress', start_date: '2025-02-01', target_completion_date: '2025-05-15', total_vehicles: 85, completed_vehicles: 52, total_tasks: 85, completed_tasks: 52, notes: 'GPS-200 install across all long-haul trucks.', created_at: '2025-01-10T10:00:00Z', updated_at: '2025-03-27T12:00:00Z' },
  { id: id('prj', 4), tenant_id: TENANT, customer_id: id('cust', 3), customer_name: 'Pacific Freight Co.', name: 'Pacific Full Telematics Suite', sf_opportunity_id: 'SF-2025-0523', status: 'draft', start_date: '2025-04-01', target_completion_date: '2025-09-30', total_vehicles: 200, completed_vehicles: 0, total_tasks: 400, completed_tasks: 0, notes: 'ELD + Dashcam combo install. Awaiting PO.', created_at: '2025-03-01T10:00:00Z', updated_at: '2025-03-20T10:00:00Z' },
  { id: id('prj', 5), tenant_id: TENANT, customer_id: id('cust', 2), customer_name: 'Summit Transport', name: 'Summit Uninstall Legacy Devices', status: 'on_hold', start_date: '2025-02-15', target_completion_date: '2025-04-15', total_vehicles: 30, completed_vehicles: 8, total_tasks: 30, completed_tasks: 8, notes: 'Uninstall old CompetitorX ELDs. On hold — waiting for replacement devices.', created_at: '2025-02-10T10:00:00Z', updated_at: '2025-03-15T10:00:00Z' },
  { id: id('prj', 6), tenant_id: TENANT, customer_id: id('cust', 1), customer_name: 'Acme Logistics', name: 'Acme 2024 Holiday Fleet Expansion', sf_opportunity_id: 'SF-2024-0398', status: 'completed', start_date: '2024-09-01', target_completion_date: '2024-12-15', total_vehicles: 60, completed_vehicles: 60, total_tasks: 60, completed_tasks: 60, created_at: '2024-08-15T10:00:00Z', updated_at: '2024-12-12T10:00:00Z' },
  { id: id('prj', 7), tenant_id: TENANT, customer_id: id('cust', 3), customer_name: 'Pacific Freight Co.', name: 'Pacific Pilot Program', sf_opportunity_id: 'SF-2024-0410', status: 'completed', start_date: '2024-10-01', target_completion_date: '2024-11-30', total_vehicles: 10, completed_vehicles: 10, total_tasks: 10, completed_tasks: 10, created_at: '2024-09-20T10:00:00Z', updated_at: '2024-11-28T10:00:00Z' },
  { id: id('prj', 8), tenant_id: TENANT, customer_id: id('cust', 2), customer_name: 'Summit Transport', name: 'Summit Cancelled RFP', status: 'cancelled', start_date: '2025-01-01', target_completion_date: '2025-03-31', total_vehicles: 50, completed_vehicles: 0, total_tasks: 0, completed_tasks: 0, notes: 'Customer cancelled RFP.', created_at: '2024-12-01T10:00:00Z', updated_at: '2025-01-05T10:00:00Z' },
];

// ─── Vehicles ────────────────────────────────────────────────
const vehicleTemplates = [
  { year: 2023, make: 'Freightliner', model: 'Cascadia', color: 'White' },
  { year: 2024, make: 'Peterbilt', model: '579', color: 'Silver' },
  { year: 2022, make: 'Kenworth', model: 'T680', color: 'Red' },
  { year: 2023, make: 'Volvo', model: 'VNL 860', color: 'Blue' },
  { year: 2024, make: 'International', model: 'LT Series', color: 'Black' },
  { year: 2023, make: 'Mack', model: 'Anthem', color: 'Gray' },
  { year: 2022, make: 'Ford', model: 'F-650', color: 'White' },
  { year: 2024, make: 'RAM', model: '5500', color: 'Silver' },
];

const cities = [
  { city: 'Los Angeles', state: 'CA', zip: '90012' },
  { city: 'Chicago', state: 'IL', zip: '60601' },
  { city: 'Houston', state: 'TX', zip: '77001' },
  { city: 'Phoenix', state: 'AZ', zip: '85001' },
  { city: 'Portland', state: 'OR', zip: '97201' },
  { city: 'Denver', state: 'CO', zip: '80201' },
  { city: 'Atlanta', state: 'GA', zip: '30301' },
  { city: 'Seattle', state: 'WA', zip: '98101' },
];

function generateVin(i: number): string {
  const chars = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
  let vin = '1FT';
  for (let j = 0; j < 14; j++) {
    vin += chars[(i * 7 + j * 13) % chars.length];
  }
  return vin;
}

const vehicleStatuses: Vehicle['status'][] = ['completed', 'completed', 'completed', 'in_progress', 'scheduled', 'pending'];

const projectCustomerMap: Record<number, string> = {
  0: id('cust', 1), // prj-0001 → Acme
  1: id('cust', 1), // prj-0002 → Acme
  2: id('cust', 2), // prj-0003 → Summit
  3: id('cust', 3), // prj-0004 → Pacific
};

export const vehicles: Vehicle[] = Array.from({ length: 40 }, (_, i) => {
  const tmpl = vehicleTemplates[i % vehicleTemplates.length];
  const loc = cities[i % cities.length];
  const projIdx = i < 15 ? 0 : i < 22 ? 1 : i < 32 ? 2 : 3;
  const status = vehicleStatuses[i % vehicleStatuses.length];

  return {
    id: id('veh', i + 1),
    project_id: projects[projIdx].id,
    customer_id: projectCustomerMap[projIdx],
    fleet_number: `${['ACM', 'ACM', 'SMT', 'PAC'][projIdx]}-${String(i + 1).padStart(4, '0')}`,
    vin: generateVin(i + 1),
    year: tmpl.year,
    make: tmpl.make,
    model: tmpl.model,
    color: tmpl.color,
    location_address: `${1000 + i * 100} Industrial Blvd`,
    location_city: loc.city,
    location_state: loc.state,
    location_zip: loc.zip,
    status,
    created_at: '2025-01-15T10:00:00Z',
    updated_at: '2025-03-28T10:00:00Z',
  };
});

// Acme's broader fleet — not yet enrolled in any installation project.
// Represents the 700 vehicles outside the 300-vehicle installation scope.
const locationContacts = [
  { name: 'Rick Torres', phone: '(323) 555-2201' },
  { name: 'Angela Moore', phone: '(312) 555-2202' },
  { name: 'Kevin Hart', phone: '(713) 555-2203' },
  { name: 'Lisa Park', phone: '(602) 555-2204' },
  { name: 'Dave Nguyen', phone: '(503) 555-2205' },
  { name: 'Sandra Wu', phone: '(720) 555-2206' },
  { name: 'James Okafor', phone: '(404) 555-2207' },
  { name: 'Maria Lopez', phone: '(206) 555-2208' },
];

export const unassignedVehicles: Vehicle[] = Array.from({ length: 50 }, (_, i) => {
  const idx = i + 40;
  const tmpl = vehicleTemplates[idx % vehicleTemplates.length];
  const loc = cities[idx % cities.length];
  const contact = locationContacts[idx % locationContacts.length];

  return {
    id: id('veh', idx + 1),
    customer_id: id('cust', 1),
    fleet_number: `ACM-${String(idx + 1).padStart(4, '0')}`,
    vin: generateVin(idx + 1),
    year: tmpl.year,
    make: tmpl.make,
    model: tmpl.model,
    color: tmpl.color,
    location_address: `${2000 + i * 50} Commerce Way`,
    location_city: loc.city,
    location_state: loc.state,
    location_zip: loc.zip,
    location_contact_name: contact.name,
    location_contact_phone: contact.phone,
    uninstall_required: i % 5 === 0,
    status: 'not_enrolled',
    created_at: '2024-06-01T10:00:00Z',
    updated_at: '2025-01-01T10:00:00Z',
  };
});

// ─── Tasks ───────────────────────────────────────────────────
const deviceTypes = ['ELD-400', 'GPS-200', 'DASHCAM-X1'];
const taskStatuses: Task['status'][] = ['completed', 'completed', 'completed', 'in_progress', 'scheduled', 'assigned', 'pending'];

const noShowReasonCategories = [
  'vehicle_not_at_location',
  'no_site_access',
  'driver_refused',
  'incorrect_address',
] as const;
const deviceWorkingStatuses: Task['device_working_status'][] = ['working', 'working', 'working', 'working', 'not_working', 'unknown'];

// Generate tasks — some vehicles have multiple tasks (different devices = child line items)
export const tasks: Task[] = (() => {
  const result: Task[] = [];
  let taskNum = 0;

  vehicles.forEach((vehicle, i) => {
    // Every 4th vehicle gets 3 tasks, every 3rd gets 2, rest get 1
    const numTasks = i % 4 === 0 ? 3 : i % 3 === 0 ? 2 : 1;

    for (let t = 0; t < numTasks; t++) {
      const status = taskStatuses[taskNum % taskStatuses.length];
      const vendorIdx = taskNum % 3;
      const techIdx = taskNum % technicians.length;
      const deviceCode = deviceTypes[(i + t) % deviceTypes.length]; // Different device per task on same vehicle
      const isNoShow = taskNum === 5 || taskNum === 19 || taskNum === 27;
      const finalStatus = isNoShow ? ('no_show' as const) : status;

      result.push({
        id: id('tsk', taskNum + 1),
        project_id: vehicle.project_id,
        vehicle_id: vehicle.id,
        vehicle_vin: vehicle.vin,
        vehicle_make: vehicle.make,
        vehicle_model: vehicle.model,
        vehicle_year: vehicle.year,
        vendor_assignment_id: id('va', vendorIdx + 1),
        vendor_name: vendors[vendorIdx].name,
        technician_id: technicians[techIdx].id,
        technician_name: technicians[techIdx].name,
        type: taskNum < 50 ? 'install' : 'uninstall',
        device_type_code: deviceCode,
        device_serial: status === 'completed' ? `${deviceCode}-SN-${String(taskNum + 1000).padStart(6, '0')}` : undefined,
        status: finalStatus,
        scheduled_date: `2025-${String(Math.floor(taskNum / 10) + 1).padStart(2, '0')}-${String((taskNum % 28) + 1).padStart(2, '0')}`,
        completed_at: status === 'completed' ? `2025-${String(Math.floor(taskNum / 10) + 1).padStart(2, '0')}-${String((taskNum % 28) + 1).padStart(2, '0')}T14:30:00Z` : undefined,
        completed_by_name: status === 'completed' ? technicians[techIdx].name : undefined,
        device_working_status: status === 'completed' ? deviceWorkingStatuses[taskNum % deviceWorkingStatuses.length] : undefined,
        no_show_reason: isNoShow ? noShowReasonCategories[taskNum % noShowReasonCategories.length] : undefined,
        no_show_reason_details: isNoShow && taskNum === 19 ? 'Driver arrived but could not access the depot.' : undefined,
        created_at: '2025-01-15T10:00:00Z',
        updated_at: '2025-03-28T10:00:00Z',
      });

      taskNum++;
    }
  });

  return result;
})();

// ─── Billing ─────────────────────────────────────────────────
export const billingSummaries: BillingSummary[] = [
  { id: id('bill', 1), project_id: id('prj', 1), vendor_id: id('vnd', 1), project_name: 'Acme Q1 ELD Rollout', vendor_name: 'FleetInstalls Pro', period_start: '2025-01-01', period_end: '2025-01-31', install_count: 18, uninstall_count: 0, no_show_count: 2, install_cost_cents: 135000, uninstall_cost_cents: 0, no_show_cost_cents: 5000, total_amount_cents: 140000, status: 'approved', coupa_po_number: 'PO-2025-0101', submitted_at: '2025-02-03T10:00:00Z', approved_at: '2025-02-05T14:00:00Z', created_at: '2025-02-01T10:00:00Z', updated_at: '2025-02-05T14:00:00Z' },
  { id: id('bill', 2), project_id: id('prj', 1), vendor_id: id('vnd', 1), project_name: 'Acme Q1 ELD Rollout', vendor_name: 'FleetInstalls Pro', period_start: '2025-02-01', period_end: '2025-02-28', install_count: 25, uninstall_count: 0, no_show_count: 1, install_cost_cents: 187500, uninstall_cost_cents: 0, no_show_cost_cents: 2500, total_amount_cents: 190000, status: 'synced', coupa_po_number: 'PO-2025-0201', coupa_invoice_id: 'INV-2025-0078', submitted_at: '2025-03-02T10:00:00Z', approved_at: '2025-03-04T14:00:00Z', created_at: '2025-03-01T10:00:00Z', updated_at: '2025-03-06T10:00:00Z' },
  { id: id('bill', 3), project_id: id('prj', 3), vendor_id: id('vnd', 2), project_name: 'Summit GPS Fleet Tracking', vendor_name: 'TelematicsTech', period_start: '2025-02-01', period_end: '2025-02-28', install_count: 22, uninstall_count: 0, no_show_count: 3, install_cost_cents: 176000, uninstall_cost_cents: 0, no_show_cost_cents: 7500, total_amount_cents: 183500, status: 'submitted', submitted_at: '2025-03-03T10:00:00Z', created_at: '2025-03-01T10:00:00Z', updated_at: '2025-03-03T10:00:00Z' },
  { id: id('bill', 4), project_id: id('prj', 1), vendor_id: id('vnd', 1), project_name: 'Acme Q1 ELD Rollout', vendor_name: 'FleetInstalls Pro', period_start: '2025-03-01', period_end: '2025-03-31', install_count: 20, uninstall_count: 0, no_show_count: 0, install_cost_cents: 150000, uninstall_cost_cents: 0, no_show_cost_cents: 0, total_amount_cents: 150000, status: 'draft', created_at: '2025-03-28T10:00:00Z', updated_at: '2025-03-28T10:00:00Z' },
  { id: id('bill', 5), project_id: id('prj', 3), vendor_id: id('vnd', 2), project_name: 'Summit GPS Fleet Tracking', vendor_name: 'TelematicsTech', period_start: '2025-03-01', period_end: '2025-03-31', install_count: 15, uninstall_count: 0, no_show_count: 1, install_cost_cents: 120000, uninstall_cost_cents: 0, no_show_cost_cents: 2500, total_amount_cents: 122500, status: 'draft', created_at: '2025-03-28T10:00:00Z', updated_at: '2025-03-28T10:00:00Z' },
  { id: id('bill', 6), project_id: id('prj', 2), vendor_id: id('vnd', 3), project_name: 'Acme Dashcam Phase 2', vendor_name: 'DriveLink Solutions', period_start: '2025-03-01', period_end: '2025-03-31', install_count: 12, uninstall_count: 0, no_show_count: 0, install_cost_cents: 84000, uninstall_cost_cents: 0, no_show_cost_cents: 0, total_amount_cents: 84000, status: 'rejected', submitted_at: '2025-03-25T10:00:00Z', created_at: '2025-03-24T10:00:00Z', updated_at: '2025-03-26T10:00:00Z' },
];

// ─── Audit Logs ──────────────────────────────────────────────
export const auditLogs: AuditLog[] = [
  { id: id('aud', 1), entity_type: 'project', entity_id: id('prj', 1), action: 'status_change', actor_id: id('usr', 1), actor_email: 'ops@motive-demo.com', module: 'projects', changes: { status: { old: 'active', new: 'in_progress' } }, created_at: '2025-03-28T15:00:00Z' },
  { id: id('aud', 2), entity_type: 'task', entity_id: id('tsk', 5), action: 'completed', actor_id: id('tech', 1), actor_email: 'carlos@fleetinstalls.com', module: 'tasks', metadata: { device_serial: 'ELD-400-SN-001005', validation_passed: true }, created_at: '2025-03-28T14:30:00Z' },
  { id: id('aud', 3), entity_type: 'billing', entity_id: id('bill', 2), action: 'synced_to_coupa', actor_id: id('usr', 1), actor_email: 'ops@motive-demo.com', module: 'billing', metadata: { coupa_invoice_id: 'INV-2025-0078' }, created_at: '2025-03-06T10:00:00Z' },
  { id: id('aud', 4), entity_type: 'vendor', entity_id: id('vnd', 4), action: 'deactivated', actor_id: id('usr', 1), actor_email: 'ops@motive-demo.com', module: 'vendors', changes: { is_active: { old: true, new: false } }, created_at: '2025-01-20T08:00:00Z' },
  { id: id('aud', 5), entity_type: 'technician', entity_id: id('tech', 3), action: 'created', actor_id: id('usr', 1), actor_email: 'ops@motive-demo.com', module: 'technicians', created_at: '2025-01-05T10:00:00Z' },
  { id: id('aud', 6), entity_type: 'task', entity_id: id('tsk', 12), action: 'assigned', actor_id: id('usr', 1), actor_email: 'ops@motive-demo.com', module: 'tasks', changes: { technician_id: { old: null, new: id('tech', 2) } }, created_at: '2025-03-27T09:00:00Z' },
  { id: id('aud', 7), entity_type: 'project', entity_id: id('prj', 4), action: 'created', actor_id: id('usr', 1), actor_email: 'ops@motive-demo.com', module: 'projects', created_at: '2025-03-01T10:00:00Z' },
  { id: id('aud', 8), entity_type: 'billing', entity_id: id('bill', 6), action: 'rejected', actor_id: id('usr', 1), actor_email: 'ops@motive-demo.com', module: 'billing', metadata: { reason: 'Line items do not match completion records' }, created_at: '2025-03-26T10:00:00Z' },
  { id: id('aud', 9), entity_type: 'vehicle', entity_id: id('veh', 10), action: 'location_updated', actor_id: id('usr', 20), actor_email: 'fleet@acmelogistics.com', module: 'vehicles', changes: { location_city: { old: 'Phoenix', new: 'Tucson' } }, created_at: '2025-03-25T16:00:00Z' },
  { id: id('aud', 10), entity_type: 'rbac', entity_id: 'role-vendor-admin', action: 'permissions_updated', actor_id: id('usr', 1), actor_email: 'ops@motive-demo.com', module: 'admin', metadata: { added: ['vendor.billing.view'], removed: [] }, created_at: '2025-03-20T11:00:00Z' },
];

// ─── Messages ────────────────────────────────────────────────
export const messages: Message[] = [
  // Acme Q1 ELD Rollout (prj-0001) — active thread
  { id: id('msg', 1), project_id: id('prj', 1), sender_id: id('usr', 2), sender_name: 'Sarah Johnson', sender_type: 'internal', body: 'Vendor team, please prioritize the remaining 42 vehicles in the LA depot. DOT deadline approaching.', is_read: true, created_at: '2025-03-27T09:00:00Z' },
  { id: id('msg', 2), project_id: id('prj', 1), sender_id: id('usr', 10), sender_name: 'Jordan Patel', sender_type: 'vendor', body: 'Understood. Carlos and Emily are scheduled for LA depot next week — 15 installs planned Mon–Wed.', is_read: true, created_at: '2025-03-27T10:30:00Z' },
  { id: id('msg', 3), project_id: id('prj', 1), sender_id: id('usr', 20), sender_name: 'Sam Chen', sender_type: 'customer', body: 'We have 5 trucks moving from LA to Phoenix depot on Friday. Can we reschedule those installs?', is_read: false, created_at: '2025-03-28T08:00:00Z' },
  { id: id('msg', 4), project_id: id('prj', 1), sender_id: id('usr', 2), sender_name: 'Sarah Johnson', sender_type: 'internal', body: 'Sam — yes, we can reschedule. I\'ll coordinate with FleetInstalls to move those 5 to Phoenix for early next week.', is_read: true, created_at: '2025-03-28T09:15:00Z' },
  { id: id('msg', 5), project_id: id('prj', 1), sender_id: id('usr', 10), sender_name: 'Jordan Patel', sender_type: 'vendor', body: 'Phoenix depot confirmed. Carlos can handle those 5 on Monday/Tuesday. Will upload the updated schedule today.', is_read: false, created_at: '2025-03-28T11:00:00Z' },

  // Acme Dashcam Phase 2 (prj-0002)
  { id: id('msg', 6), project_id: id('prj', 2), sender_id: id('usr', 2), sender_name: 'Sarah Johnson', sender_type: 'internal', body: 'Dashcam Phase 2 kickoff — DriveLink will handle the first batch of 15 vehicles in Houston.', is_read: true, created_at: '2025-03-20T11:00:00Z' },
  { id: id('msg', 7), project_id: id('prj', 2), sender_id: id('usr', 12), sender_name: 'Raj Gupta', sender_type: 'vendor', body: 'James is ready for the Houston batch. We have all DASHCAM-X1 units in stock. Starting next Monday.', is_read: true, created_at: '2025-03-20T14:30:00Z' },
  { id: id('msg', 8), project_id: id('prj', 2), sender_id: id('usr', 20), sender_name: 'Sam Chen', sender_type: 'customer', body: 'Quick question — will the dashcams require any additional wiring beyond what the ELDs use?', is_read: true, created_at: '2025-03-21T08:00:00Z' },
  { id: id('msg', 9), project_id: id('prj', 2), sender_id: id('usr', 2), sender_name: 'Sarah Johnson', sender_type: 'internal', body: 'The DASHCAM-X1 uses a separate power tap but same data bus. No extra wiring needed for vehicles that already have the ELD installed.', is_read: true, created_at: '2025-03-21T09:45:00Z' },

  // Summit GPS Fleet Tracking (prj-0003)
  { id: id('msg', 10), project_id: id('prj', 3), sender_id: id('usr', 2), sender_name: 'Sarah Johnson', sender_type: 'internal', body: 'Summit project is at 61% completion. On track for May 15 target.', is_read: true, created_at: '2025-03-26T14:00:00Z' },
  { id: id('msg', 11), project_id: id('prj', 3), sender_id: id('usr', 11), sender_name: 'Maria Santos', sender_type: 'vendor', body: 'David and Sarah finished the Chicago depot yesterday — 8 installs, all verified. Moving to the Denver batch tomorrow.', is_read: true, created_at: '2025-03-27T08:00:00Z' },
  { id: id('msg', 12), project_id: id('prj', 3), sender_id: id('usr', 2), sender_name: 'Sarah Johnson', sender_type: 'internal', body: 'Great work on Chicago. Denver batch has 12 vehicles — can we target completion by end of next week?', is_read: false, created_at: '2025-03-27T10:00:00Z' },

  // Summit Uninstall Legacy Devices (prj-0005) — on hold thread
  { id: id('msg', 13), project_id: id('prj', 5), sender_id: id('usr', 2), sender_name: 'Sarah Johnson', sender_type: 'internal', body: 'Putting this project on hold — Summit is waiting for replacement ELD-400 devices to arrive before we remove the old units.', is_read: true, created_at: '2025-03-15T10:00:00Z' },
  { id: id('msg', 14), project_id: id('prj', 5), sender_id: id('usr', 11), sender_name: 'Maria Santos', sender_type: 'vendor', body: 'Acknowledged. We\'ll keep the uninstall team on standby. Let us know when we\'re clear to resume.', is_read: true, created_at: '2025-03-15T11:30:00Z' },
];

// ─── Device Pool ─────────────────────────────────────────────
export const devicePool: DevicePoolItem[] = Array.from({ length: 20 }, (_, i) => {
  const code = deviceTypes[i % deviceTypes.length];
  const statuses: DevicePoolItem['status'][] = ['available', 'available', 'reserved', 'installed', 'installed'];
  return {
    id: id('dev', i + 1),
    project_id: projects[i % 3].id,
    device_type_code: code,
    device_serial: `${code}-SN-${String(i + 2000).padStart(6, '0')}`,
    status: statuses[i % statuses.length],
    created_at: '2025-01-15T10:00:00Z',
    updated_at: '2025-03-28T10:00:00Z',
  };
});

// ─── Dashboard Stats ─────────────────────────────────────────
export const dashboardStats: DashboardStats = {
  active_projects: 4,
  total_vehicles: 540,
  tasks_completed_today: 7,
  pending_billing: 272500,
  completion_rate: 62.4,
  projects_by_status: {
    draft: 1,
    active: 1,
    in_progress: 2,
    on_hold: 1,
    completed: 2,
    cancelled: 1,
  },
  tasks_by_status: {
    pending: 45,
    assigned: 30,
    scheduled: 55,
    in_progress: 20,
    completed: 160,
    failed: 8,
    cancelled: 2,
    no_show: 3,
  },
  recent_completions: tasks.filter((t) => t.status === 'completed').slice(0, 5),
};

// ─── RBAC ────────────────────────────────────────────────────
export const rbacRoles = [
  { id: 'role-super-admin', name: 'super_admin', description: 'Full system access', is_system: true, permissions: ['projects.view', 'projects.create', 'projects.edit', 'projects.delete', 'vehicles.view', 'vehicles.create', 'vehicles.edit', 'tasks.view', 'tasks.create', 'tasks.assign', 'tasks.complete', 'vendors.view', 'vendors.create', 'vendors.edit', 'technicians.view', 'technicians.create', 'billing.view', 'billing.submit', 'billing.approve', 'audit.view', 'audit.export', 'admin.users', 'admin.rbac', 'admin.settings', 'coupa.sync'] },
  { id: 'role-ops-manager', name: 'ops_manager', description: 'Operations management', is_system: true, permissions: ['projects.view', 'projects.create', 'projects.edit', 'vehicles.view', 'vehicles.create', 'vehicles.edit', 'tasks.view', 'tasks.create', 'tasks.assign', 'vendors.view', 'technicians.view', 'billing.view', 'billing.submit', 'audit.view'] },
  { id: 'role-ops-coordinator', name: 'ops_coordinator', description: 'Day-to-day task coordination', is_system: false, permissions: ['projects.view', 'vehicles.view', 'tasks.view', 'tasks.create', 'tasks.assign', 'vendors.view', 'technicians.view'] },
  { id: 'role-finance', name: 'finance', description: 'Billing and financial management', is_system: true, permissions: ['projects.view', 'billing.view', 'billing.submit', 'billing.approve', 'audit.view', 'coupa.sync'] },
  { id: 'role-vendor-admin', name: 'vendor_admin', description: 'Vendor portal administrator', is_system: true, permissions: ['vendor.projects.view', 'vendor.tasks.view', 'vendor.tasks.complete', 'vendor.technicians.view', 'vendor.technicians.create', 'vendor.billing.view', 'vendor.schedule.view'] },
  { id: 'role-vendor-tech', name: 'vendor_technician', description: 'Vendor field technician', is_system: true, permissions: ['vendor.tasks.view', 'vendor.tasks.complete', 'vendor.schedule.view'] },
  { id: 'role-customer-admin', name: 'customer_admin', description: 'Customer portal administrator', is_system: true, permissions: ['portal.overview', 'portal.vehicles.view', 'portal.vendors.view', 'portal.locations.view', 'portal.messages.view'] },
  { id: 'role-customer-viewer', name: 'customer_viewer', description: 'Read-only customer access', is_system: true, permissions: ['portal.overview', 'portal.vehicles.view'] },
];

export const rbacPermissions = [
  { id: 'p-01', name: 'projects.view', module: 'projects', description: 'View projects' },
  { id: 'p-02', name: 'projects.create', module: 'projects', description: 'Create projects' },
  { id: 'p-03', name: 'projects.edit', module: 'projects', description: 'Edit projects' },
  { id: 'p-04', name: 'projects.delete', module: 'projects', description: 'Delete projects' },
  { id: 'p-05', name: 'vehicles.view', module: 'vehicles', description: 'View vehicles' },
  { id: 'p-06', name: 'vehicles.create', module: 'vehicles', description: 'Add vehicles' },
  { id: 'p-07', name: 'vehicles.edit', module: 'vehicles', description: 'Edit vehicles' },
  { id: 'p-08', name: 'tasks.view', module: 'tasks', description: 'View tasks' },
  { id: 'p-09', name: 'tasks.create', module: 'tasks', description: 'Create tasks' },
  { id: 'p-10', name: 'tasks.assign', module: 'tasks', description: 'Assign tasks to vendors/techs' },
  { id: 'p-11', name: 'tasks.complete', module: 'tasks', description: 'Mark tasks as complete' },
  { id: 'p-12', name: 'vendors.view', module: 'vendors', description: 'View vendors' },
  { id: 'p-13', name: 'vendors.create', module: 'vendors', description: 'Create vendors' },
  { id: 'p-14', name: 'vendors.edit', module: 'vendors', description: 'Edit vendors' },
  { id: 'p-15', name: 'technicians.view', module: 'technicians', description: 'View technicians' },
  { id: 'p-16', name: 'technicians.create', module: 'technicians', description: 'Create technicians' },
  { id: 'p-17', name: 'billing.view', module: 'billing', description: 'View billing records' },
  { id: 'p-18', name: 'billing.submit', module: 'billing', description: 'Submit billing' },
  { id: 'p-19', name: 'billing.approve', module: 'billing', description: 'Approve or reject billing' },
  { id: 'p-20', name: 'audit.view', module: 'audit', description: 'View audit logs' },
  { id: 'p-21', name: 'audit.export', module: 'audit', description: 'Export audit logs' },
  { id: 'p-22', name: 'admin.users', module: 'admin', description: 'Manage users' },
  { id: 'p-23', name: 'admin.rbac', module: 'admin', description: 'Manage roles and permissions' },
  { id: 'p-24', name: 'admin.settings', module: 'admin', description: 'Manage system settings' },
  { id: 'p-25', name: 'coupa.sync', module: 'billing', description: 'Sync invoices to Coupa' },
  { id: 'p-26', name: 'vendor.projects.view', module: 'vendor', description: 'View assigned projects' },
  { id: 'p-27', name: 'vendor.tasks.view', module: 'vendor', description: 'View assigned tasks' },
  { id: 'p-28', name: 'vendor.tasks.complete', module: 'vendor', description: 'Complete tasks' },
  { id: 'p-29', name: 'vendor.technicians.view', module: 'vendor', description: 'View technicians' },
  { id: 'p-30', name: 'vendor.technicians.create', module: 'vendor', description: 'Add technicians' },
  { id: 'p-31', name: 'vendor.billing.view', module: 'vendor', description: 'View billing' },
  { id: 'p-32', name: 'vendor.schedule.view', module: 'vendor', description: 'View schedule' },
  { id: 'p-33', name: 'portal.overview', module: 'portal', description: 'View overview dashboard' },
  { id: 'p-34', name: 'portal.vehicles.view', module: 'portal', description: 'View fleet vehicles' },
  { id: 'p-35', name: 'portal.vendors.view', module: 'portal', description: 'View assigned vendors' },
  { id: 'p-36', name: 'portal.locations.view', module: 'portal', description: 'View and request location changes' },
  { id: 'p-37', name: 'portal.messages.view', module: 'portal', description: 'View and send messages' },
];

// ─── Admin Users ─────────────────────────────────────────────
export const adminUsers = [
  { id: id('usr', 1), email: 'ops@motive-demo.com', name: 'Alex Rivera', user_type: 'internal' as const, roles: ['super_admin'], is_active: true, created_at: '2024-08-01T10:00:00Z' },
  { id: id('usr', 2), email: 'sarah.j@motive-demo.com', name: 'Sarah Johnson', user_type: 'internal' as const, roles: ['ops_manager'], is_active: true, created_at: '2024-09-15T10:00:00Z' },
  { id: id('usr', 3), email: 'mike.w@motive-demo.com', name: 'Mike Wilson', user_type: 'internal' as const, roles: ['ops_coordinator'], is_active: true, created_at: '2024-10-01T10:00:00Z' },
  { id: id('usr', 4), email: 'finance@motive-demo.com', name: 'Dana Lee', user_type: 'internal' as const, roles: ['finance'], is_active: true, created_at: '2024-11-01T10:00:00Z' },
  { id: id('usr', 10), email: 'manager@fleetinstalls.com', name: 'Jordan Patel', user_type: 'vendor' as const, roles: ['vendor_admin'], is_active: true, created_at: '2024-11-15T10:00:00Z' },
  { id: id('usr', 11), email: 'maria@telematicstech.com', name: 'Maria Santos', user_type: 'vendor' as const, roles: ['vendor_admin'], is_active: true, created_at: '2024-12-01T10:00:00Z' },
  { id: id('usr', 20), email: 'fleet@acmelogistics.com', name: 'Sam Chen', user_type: 'customer' as const, roles: ['customer_admin'], is_active: true, created_at: '2024-12-20T10:00:00Z' },
  { id: id('usr', 21), email: 'ops@summittransport.com', name: 'Taylor Brooks', user_type: 'customer' as const, roles: ['customer_viewer'], is_active: true, created_at: '2025-01-10T10:00:00Z' },
];
