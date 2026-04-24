# Business Requirements Document
## Motive Installation Management Platform (MIMP)

**Version:** 1.0
**Date:** March 2026
**Status:** Draft
**Prepared By:** Motive Operations & Product Team

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Business Context & Goals](#2-business-context--goals)
3. [Stakeholders & Personas](#3-stakeholders--personas)
4. [System Architecture Overview](#4-system-architecture-overview)
5. [Role-Based Access Control (RBAC)](#5-role-based-access-control-rbac)
6. [Authentication & Security](#6-authentication--security)
7. [Internal Operations Portal — Dashboard](#7-internal-operations-portal--dashboard)
8. [Vendor Partner Portal](#8-vendor-partner-portal)
9. [Customer / Fleet Owner Portal](#9-customer--fleet-owner-portal)
10. [Messaging & Collaboration](#10-messaging--collaboration)
11. [Billing & Financial Workflow](#11-billing--financial-workflow)
12. [Audit & Compliance](#12-audit--compliance)
13. [Integrations](#13-integrations)
14. [Data Entities & Relationships](#14-data-entities--relationships)
15. [Non-Functional Requirements](#15-non-functional-requirements)
16. [Demo Mode](#16-demo-mode)
17. [Glossary](#17-glossary)

---

## 1. Executive Summary

The Motive Installation Management Platform (MIMP) is a multi-tenant, role-based SaaS application that manages the end-to-end lifecycle of fleet telematics device installations and uninstallations. It connects three distinct user groups — Motive's internal operations team, third-party vendor partners, and fleet customers — on a single platform with tailored experiences for each.

The platform enables:
- **Project planning and tracking** from initial vehicle staging through task completion
- **Vendor and technician assignment and scheduling** across external and internal (Motive) resources
- **Customer self-service** for vehicle upload, project visibility, and service request submission
- **Financial reconciliation** via billing summaries and Coupa procurement integration
- **Enterprise-grade compliance** through full audit logging and RBAC

---

## 2. Business Context & Goals

### Problem Statement

Fleet telematics device installation is a high-volume, operationally complex process. Motive coordinates installations across dozens of vendor partners and thousands of vehicles per customer. Today this is managed through spreadsheets, email chains, and disconnected tools — leading to missed installs, billing errors, and lack of real-time visibility for both customers and internal operations.

### Business Goals

| Goal | Description |
|------|-------------|
| **Operational Efficiency** | Replace manual coordination with a structured, role-driven workflow platform |
| **Vendor Accountability** | Track technician assignments, scheduled dates, and outcomes per task |
| **Customer Transparency** | Give fleet customers real-time visibility into project progress without exposing internal logistics |
| **Financial Accuracy** | Automate billing generation from completed tasks and sync to Coupa for procurement |
| **Audit Readiness** | Maintain a full immutable log of all state changes across all entities |
| **Scalability** | Support multiple tenants, customers, and vendor organizations from a single deployment |

### Success Metrics

- Reduction in unassigned tasks at project close
- Billing cycle time from completion to Coupa sync
- Customer portal adoption rate (self-service uploads, project tracking)
- Failed installation rate and re-assignment turnaround time

---

## 3. Stakeholders & Personas

### 3.1 Motive Internal — Operations Manager (Project Manager)

**Example User:** Sarah Johnson
**Role:** `ops_manager`
**Landing Page:** `/dashboard`

Responsible for day-to-day coordination of installation projects. Creates and manages projects, monitors task progress, assigns vendors and technicians (for internal Motive resources), reviews billing, and communicates with both vendor partners and customers.

**Key Needs:**
- Full project lifecycle visibility (all projects, all statuses)
- Vehicle-level and task-level drill-down
- Assign vendors to tasks; assign Motive internal technicians directly with scheduling
- Review and action billing (submit, approve, reject)
- Export data for reporting

---

### 3.2 Motive Internal — System Administrator

**Example User:** Alex Rivera
**Role:** `super_admin`
**Landing Page:** `/dashboard`

Manages platform configuration, user accounts, roles and permissions, and system-level settings. Has access to all features of the Operations Manager, plus the Admin section.

**Key Needs:**
- Create and manage internal/vendor/customer user accounts
- Configure RBAC: assign permissions to roles
- Access all system settings, integrations, and audit logs
- Coupa sync trigger authority

---

### 3.3 Vendor Partner Manager

**Example User:** Jordan Patel
**Company:** FleetInstalls Pro
**Role:** `vendor_admin`
**Landing Page:** `/vendor/projects`

Manages their organization's technician workforce and scheduling. Receives vendor-assigned task lists, plans technician schedules using their own tooling, uploads finalized schedules back to the platform, and tracks task completion and billing.

**Key Needs:**
- View all tasks assigned to their vendor per project (full task list, not filtered)
- Export task list as CSV for offline scheduling in their own tools
- Upload completed schedule CSV (Task ID → Technician, Date, Time) to update the platform
- Manage their own technician roster
- View billing summaries and payment status
- Individual and bulk technician assignment/re-assignment

---

### 3.4 Vendor Technician (Field Operations)

**Example User:** Marcus Thompson
**Company:** FleetInstalls Pro
**Role:** `vendor_technician`
**Landing Page:** `/vendor/my-tasks`

The hands-on field technician responsible for physically executing device installations and uninstallations at customer sites. They receive task assignments from their vendor manager, coordinate site logistics, perform the installation work, and report completion status back to the platform. This persona is critical to project success — delays or quality issues here directly impact customer satisfaction and billing finalization.

**Job-to-be-Done:**
- Know exactly which vehicle installations they are responsible for today and this week
- Quickly navigate to task details (vehicle location, contact info, device specs, special instructions)
- Confirm task completion in the field without administrative overhead
- Track their own schedule and workload to optimize route planning
- Receive real-time updates if task assignments change or are reassigned

**Key Needs:**
- **Task List View:** Personalized list of tasks assigned to them, filterable by date, project, status (pending, scheduled, completed, no-show)
- **Task Detail Drill-Down:** Vehicle info (VIN, location, contact), device type, install steps, any special requirements, and photographic reference material
- **Quick Status Updates:** Mark task as complete with timestamp; capture completion metadata (device serial number, install issues, notes) without form clutter
- **Schedule Visibility:** Daily and weekly view of assigned tasks with time windows and estimated drive times between locations
- **Push Notifications:** Real-time alert when new tasks are assigned or existing assignments change
- **Offline Support:** Minimal data footprint for field areas with poor connectivity; ability to sync changes when network returns
- **Mobile-First UI:** Designed for small screens and gloved/one-handed use in vehicle/equipment environments

**Business Value:**
- **Reduced Coordination Overhead:** Technicians spend less time calling dispatchers or checking email; they self-serve task information
- **Faster Task Completion:** Real-time UI reduces friction to mark tasks done, enabling faster billing cycle
- **Quality Visibility:** Built-in metadata capture (photos, device IDs, notes) reduces re-work due to unclear documentation
- **Improved Accountability:** Time-stamped actions provide audit trail of technician activity and completion time
- **Better Resource Planning:** Vendor managers gain data on technician capacity and throughput for workforce optimization

**Success Indicators:**
- Adoption rate of mobile-first task marking (% of tasks completed via app vs. post-hoc entry)
- Average time from physical task completion to status update in platform
- Reduction in follow-up requests or clarification messages about completed installations

---

### 3.5 Customer / Fleet Owner — Portal User

**Example User:** Sam Chen
**Company:** Acme Logistics
**Role:** `customer_admin`
**Landing Page:** `/portal/overview`

Fleet owner, operations manager, or logistics coordinator who has complete visibility into their telematics installation program through the customer portal. This is the primary persona for all customer-facing interactions—they manage vehicles, track project progress, submit and resolve service requests, and maintain real-time communication with Motive operations.

**Key Needs:**
- **Overview Dashboard:** High-level project progress, installation completion rates, and fleet device status at a glance
- **Vehicles Management:** View full vehicle fleet with device assignment status; upload new vehicles via CSV; edit vehicle details (location, driver, asset info)
- **Project Tracking:** Track project status and completion percentage; drill into vehicle-level installation progress without seeing vendor or technician operational details
- **Service Requests:** Submit, view, and track service requests (faulty devices, improper installations, device replacement); receive status updates and resolutions from Motive team
- **Messaging & Collaboration:** Send and receive messages with Motive operations team for coordination, questions, and issue escalation
- **Portal-Only Access:** Limited to customer portal features; no access to internal operations, vendor management, or sensitive billing data

**Business Value:**
- Customers maintain self-service control over their fleet installations without operational complexity
- Real-time visibility reduces support inquiries and improves customer confidence in project delivery
- Service request tracking provides transparency and accountability for quality issues
- Messaging channel enables direct escalation and problem resolution

---

## 4. System Architecture Overview

### Portals

| Portal | URL Prefix | Audience |
|--------|-----------|----------|
| Internal Operations Dashboard | `/dashboard`, `/admin` | Motive internal staff |
| Vendor Partner Portal | `/vendor` | Third-party installation vendors |
| Customer Portal | `/portal` | Fleet owners / customers |

### Tech Stack

**Frontend:**
- Next.js 14+ (App Router, React Server Components)
- TypeScript
- Tailwind CSS with a custom component library (Button, Modal, Card, DataTable, StatusBadge, Select, Input, Badge)
- Lucide React icons
- Custom hooks: `useApi`, `usePaginatedApi`, `useMutation`, `useSession`

**Backend:**
- NestJS (modular, TypeScript)
- PostgreSQL database with Kysely query builder
- Multi-tenancy via `tenant_id` on all core entities
- JWT authentication with HttpOnly cookie sessions
- Guards: `JwtAuthGuard`, `PermissionsGuard`, `TenantGuard`
- Interceptors: `AuditInterceptor`, `LoggingInterceptor`, `TransformInterceptor`

**API Response Format:**
```json
{
  "data": [...],
  "meta": { "page": 1, "limit": 25, "total": 100, "total_pages": 4 }
}
```

---

## 5. Role-Based Access Control (RBAC)

### 5.1 Roles

#### Internal Roles

| Role | Description |
|------|-------------|
| `super_admin` | Full platform access including admin configuration |
| `ops_manager` | Project, task, vendor, billing management |
| `ops_coordinator` | Task creation and assignment only |
| `finance` | Billing view, submit, approve, and Coupa sync |

#### Vendor Roles

| Role | Description |
|------|-------------|
| `vendor_admin` | Manage technicians, view assigned projects/tasks/billing, upload schedules |
| `vendor_technician` | View and complete assigned tasks, view schedule |

#### Customer Roles

| Role | Description |
|------|-------------|
| `customer_admin` | Full customer portal access: overview, vehicles, projects, service requests, messages, and vehicle upload |

---

### 5.2 Permissions Catalog (37 permissions)

| Module | Permission | Description |
|--------|-----------|-------------|
| Projects | `projects.view` | View project list and detail |
| Projects | `projects.create` | Create new projects |
| Projects | `projects.edit` | Edit project details and status |
| Projects | `projects.delete` | Delete projects |
| Vehicles | `vehicles.view` | View vehicles |
| Vehicles | `vehicles.create` | Add vehicles to projects |
| Vehicles | `vehicles.edit` | Edit vehicle details |
| Tasks | `tasks.view` | View tasks |
| Tasks | `tasks.create` | Create tasks |
| Tasks | `tasks.assign` | Assign vendors/technicians to tasks |
| Tasks | `tasks.complete` | Mark tasks complete or no-show |
| Vendors | `vendors.view` | View vendor list and detail |
| Vendors | `vendors.create` | Create vendor records |
| Vendors | `vendors.edit` | Edit vendor info and pricing |
| Technicians | `technicians.view` | View technician list |
| Technicians | `technicians.create` | Add technicians |
| Billing | `billing.view` | View billing summaries |
| Billing | `billing.submit` | Submit billing for approval |
| Billing | `billing.approve` | Approve or reject billing |
| Audit | `audit.view` | View audit logs |
| Audit | `audit.export` | Export audit logs as CSV |
| Admin | `admin.users` | Manage platform users |
| Admin | `admin.rbac` | Manage roles and permissions |
| Admin | `admin.settings` | Manage system settings |
| Integrations | `coupa.sync` | Trigger Coupa invoice sync |
| Vendor Portal | `vendor.projects.view` | View assigned projects |
| Vendor Portal | `vendor.tasks.view` | View assigned tasks |
| Vendor Portal | `vendor.tasks.complete` | Complete or no-show tasks |
| Vendor Portal | `vendor.technicians.view` | View own technicians |
| Vendor Portal | `vendor.technicians.create` | Add technicians to own org |
| Vendor Portal | `vendor.billing.view` | View own billing summaries |
| Vendor Portal | `vendor.schedule.view` | View schedule |
| Customer Portal | `portal.overview` | View project overview dashboard |
| Customer Portal | `portal.vehicles.view` | View vehicle fleet |
| Customer Portal | `portal.vendors.view` | View assigned vendors (name/contact only) |
| Customer Portal | `portal.locations.view` | View vehicle locations |
| Customer Portal | `portal.messages.view` | View and send messages |

---

### 5.3 RBAC Management (Admin)

- Administrators can view and edit role → permission mappings via `/admin/rbac`
- Permissions are grouped by module with toggle checkboxes per role
- Both system roles (immutable) and custom roles are supported
- All RBAC changes are written to the audit log
- New roles can be created with a name, description, and initial permission set

---

## 6. Authentication & Security

### 6.1 Authentication Flow

1. User navigates to `/login`
2. SSO redirect to Okta OAuth2 authorization endpoint
3. Okta issues authorization code; platform exchanges for tokens
4. JWT issued with user claims (email, name, user_type, tenant_id, roles)
5. Session stored as HttpOnly cookie (`imp_session`)
6. All subsequent API requests carry the session cookie
7. Refresh token rotation with revocation tracking on logout

### 6.2 Middleware Enforcement

Next.js Edge Middleware (`src/middleware.ts`) enforces portal routing on every request:

| Request Path | Required Session State |
|-------------|----------------------|
| `/dashboard/*`, `/admin/*` | Internal user session |
| `/vendor/*` | Vendor user session |
| `/portal/*` | Customer user session |
| `/login`, `/auth/*` | Public (no session required) |

### 6.3 Multi-Tenancy

- All core entities carry a `tenant_id` foreign key
- Backend `TenantGuard` injects tenant context from JWT claims
- Cross-tenant data access is blocked at the database query level
- Vendor users are additionally scoped by `vendor_id`
- Customer users are additionally scoped by `customer_id`

---

## 7. Internal Operations Portal — Dashboard

### 7.1 Dashboard Home (`/dashboard`)

**Purpose:** High-level operational health at a glance.

**KPI Tiles (4):**
- Active Projects — count of projects in `active` or `in_progress` status
- Vehicles in Pipeline — count of vehicles not yet completed
- Completion Rate — % tasks completed, with trend indicator (↑/↓ vs prior period)
- Pending Billing — count of billing summaries in `draft` or `submitted` status

**Alert Banner:**
- Displayed when any of the following exist: failed installations, unassigned tasks, on-hold projects
- Color-coded by severity; each alert is a link to the relevant filtered view

**Needs Attention Section:**
- Failed installs (link to tasks filtered by `status=failed`)
- Unassigned tasks (link to tasks filtered by no vendor)
- Stale in-progress tasks (overdue by >N days)
- Pending billing approvals

**Project Health:**
- Status distribution bar/chart across all projects (draft, active, in_progress, on_hold, completed, cancelled)

**Task Pipeline:**
- Stacked progress bars showing task volume by status across all active projects

**Recent Completions:**
- Last 5 completed tasks with: VIN, device type, vendor name, completion date

---

### 7.2 Projects (`/dashboard/projects`)

**List View:**

| Column | Description |
|--------|-------------|
| Project Name | Name + Salesforce Opportunity ID sub-label |
| Customer | Customer company name |
| Status | Color-coded status badge |
| Progress | Completion % progress bar (completed tasks / total tasks) |
| Vehicles | Completed / Total vehicle count |
| Target Date | Target completion date (highlighted red if overdue) |

**Filters:** Status dropdown, text search (name or customer)
**Pagination:** 25 rows per page
**Create Project:** Modal with fields: Name, Customer, Start Date, Target Completion Date, Notes

---

### 7.3 Project Detail (`/dashboard/projects/[id]`)

Tabbed interface with the following tabs:

#### Tasks Tab

Displays all tasks for the project in a **vehicle-grouped expandable table**:

**Parent Row (per Vehicle):**
- Expand/collapse chevron
- Checkbox (disabled if no assignable tasks for this vehicle)
- VIN (monospace)
- Vehicle description (Year Make Model)
- Task count badge
- Progress bar (completed tasks / total tasks for this vehicle)

**Child Header Row** (visible when vehicle is expanded):
- Column labels: Task ID, Device, Vendor, Technician, Status, Scheduled

**Child Task Rows** (one per task under the vehicle):
- Checkbox (disabled for non-assignable tasks)
- Task ID (e.g. TSK-0001, monospace, color-coded)
- Device type code
- Vendor name (or "Unassigned")
- Technician name (or "—")
- Status badge
- Scheduled date
- Action button (context-aware):
  - **"Assign"** (blue) — for `pending` tasks
  - **"Re-assign"** (orange) — for `assigned` or `failed` tasks
  - Hidden for `completed`, `in_progress`, `scheduled`, `cancelled` tasks

**Select All Behavior:**
- Select All checkbox in header only targets assignable tasks (`pending`, `assigned`, `failed`)
- Supports indeterminate state (some but not all assignable tasks selected)
- Per-vehicle checkbox only toggles assignable children

**Filtering:**
- Status filter pills: All, Pending, Assigned, Scheduled, In Progress, Completed, Failed
- Text search: VIN or Task ID

**Bulk Assign Button:** Appears in toolbar when ≥1 task is selected

---

#### Single Assign Modal

Triggered by clicking "Assign" or "Re-assign" on a task row.

**For all vendors:**
- Vendor dropdown (required)

**When "Motive Internal Installations" is selected:**
- Technician dropdown — filtered to Motive Internal technicians (required)
- Scheduled Date input (date picker)
- Scheduled Time input (time picker)
- Submit: **"Assign & Schedule"**

**When any external vendor is selected:**
- Info message: "Technician scheduling will be managed by the vendor partner manager"
- Submit: **"Assign to Vendor"**

**Re-assign context:** Modal title changes to "Re-assign Task"; currently assigned vendor is shown at top.

---

#### Bulk Assign Modal

Triggered by the "Bulk Assign" toolbar button when multiple tasks are selected.

- Displays count of selected tasks
- Vendor dropdown (required)

**When "Motive Internal Installations" is selected:**
- Technician dropdown (required)
- Scheduled Date input
- Scheduled Time input
- Submit: **"Assign & Schedule"**

**When external vendor is selected:**
- Info message with count: "X tasks will be assigned to the selected vendor..."
- Submit: **"Assign to Vendor"**

---

#### Other Project Detail Tabs

| Tab | Description |
|-----|-------------|
| **Vehicles** | Full vehicle list for the project with status, location, device assignment |
| **Vendors** | Per-vendor task breakdown with stats (assigned, completed, pending, failed, in_progress) and estimated costs |
| **Timeline** | Audit trail of all changes to the project (status changes, assignments, notes) |
| **Billing** | Billing summaries linked to this project; submit/approve/reject/sync actions |
| **Messages** | Project conversation thread with internal, vendor, and customer participants |

---

### 7.4 Vehicles (`/dashboard/vehicles`)

- Full vehicle list across all projects
- Columns: VIN, Make/Model, Year, Status, Location (city, state), Project assignment
- Filters: Status, search by VIN
- Vehicle detail page (`/dashboard/vehicles/[id]`):
  - Task history for the vehicle
  - Installed device serial numbers
  - Location details

---

### 7.5 Tasks (`/dashboard/tasks`)

- Global task list across all projects
- Columns: VIN, Type (install/uninstall badge), Device Code, Serial, Vendor, Technician, Status, Scheduled Date
- Filters: Status dropdown, Type filter, search by VIN or serial
- Export: Full task list as CSV
- Pagination: 25 rows per page

---

### 7.6 Vendors (`/dashboard/vendors`)

**List View:** All vendor organizations with active/inactive status, region, contact.

**Vendor Detail (`/dashboard/vendors/[id]`):**

| Section | Content |
|---------|---------|
| Info | Contact name, email, phone, region, active toggle |
| Technicians | Technician roster with add technician modal |
| Pricing | Device type × cost matrix (install/uninstall/no-show per device type with effective dates) |
| Performance | Task completion count, reliability score, no-show rate |

---

### 7.7 Technicians (`/dashboard/technicians`)

- Global technician list across all vendors
- Columns: Name, Email, Phone, Vendor, Status, Last Active
- Filters: Vendor, Status, search by name
- Create Technician modal: Name, Email, Phone, Vendor assignment

---

### 7.8 Billing (`/dashboard/billing`)

**List View:**

| Column | Description |
|--------|-------------|
| Project | Project name |
| Vendor | Vendor name |
| Period | Billing period (start – end dates) |
| Installs | Count of completed install tasks |
| Uninstalls | Count of completed uninstall tasks |
| No-Shows | Count of failed/no-show tasks |
| Total | Total billed amount |
| Status | draft / submitted / approved / rejected / synced |
| Coupa Invoice | Invoice ID (once synced) |

**Billing Detail Modal:**

- Line items table: Task ID, VIN, Type, Device, Amount, Completion Date
- Status-driven actions:
  - `draft` → **Submit** button
  - `submitted` → **Approve** + **Reject** buttons (reject requires reason)
  - `approved` → **Sync to Coupa** button
  - `synced` → Display Coupa Invoice ID and PO Number (read-only)
- Validation: task count must match completed records

---

### 7.9 Audit Log (`/dashboard/audit`)

- Full immutable audit trail of all platform activity
- Columns: Timestamp, Module, Action (create/update/delete/status_change/complete/assigned/synced), Entity Type, Entity ID, Actor Email
- Filters: Action type, Module
- Export: Full audit log as CSV
- Pagination: 25 rows per page

---

### 7.10 Admin Section

#### Users (`/admin/users`)

- List all platform users (internal, vendor, customer)
- Columns: Name, Email, User Type badge, Roles, Status, Last Login
- Search by name or email
- User detail modal: Edit role assignments, activate/deactivate account

#### RBAC (`/admin/rbac`)

- Two-panel layout: Role list (left) + Permission editor (right)
- Role card shows: name, description, system/custom badge, permission count
- Permission editor: grouped by module with checkbox toggles
- Save updates role → permission mapping
- Create Role modal: name, description, seed permissions

#### Settings (`/admin/settings`)

- System-level configuration
- Integration credentials (Okta, Coupa, Salesforce)
- Tenant settings

---

## 8. Vendor Partner Portal

### 8.1 Projects & Tasks (`/vendor/projects`)

**Project List:** Accordion-style expandable list scoped to the vendor's assigned projects.

**Project Row (collapsed):**
- Project name, customer, status badge
- Task count breakdown: total, done, failed, pending, technicians unassigned

**Project Row (expanded) — Task Table:**

| Column | Description |
|--------|-------------|
| Task ID | Unique task identifier (TSK-XXXX), monospace |
| VIN | Vehicle VIN, monospace |
| Vehicle | Year Make Model |
| Type | install / uninstall badge |
| Device | Device type code |
| Technician | Assigned technician name (or "Unassigned" highlighted in yellow) |
| Scheduled | Scheduled date |
| Status | Status badge |
| Action | "Assign Tech" (green) or "Re-assign" (orange) button |

**Status Filter Pills:** All, Pending, Assigned, Scheduled, In Progress, Completed, Failed
**Bulk Selection:** Checkboxes on task rows; bulk technician assign button appears in toolbar

**Project-level Actions (toolbar):**
- **Export Tasks CSV** — Downloads all tasks for the project as CSV with columns: Task ID, VIN, Vehicle, Device, Type, Location City, Location State, Location Address, Status, Scheduled Date, Technician, Notes
- **Upload Schedule** — Opens schedule upload modal

---

### 8.2 Schedule Upload Modal

**Purpose:** Allow vendor partner managers to upload a completed schedule CSV (planned in their own scheduling tools) to update task assignments globally.

**Workflow:**
1. Download template CSV (columns: task_id, technician_name, scheduled_date, scheduled_time, notes)
2. Fill in technician assignments and dates in their own tool
3. Upload completed CSV back to the platform
4. Platform validates headers and previews first 5 rows
5. On confirmation, updates all matching tasks with technician and schedule data
6. Changes are immediately visible to the Motive Project Manager in their dashboard

**Required CSV Columns:** `task_id`, `technician_name`, `scheduled_date`
**Optional CSV Columns:** `scheduled_time`, `notes`
**Validation:** Missing required columns surface a clear error message before upload is allowed

---

### 8.3 Single Assign Tech Modal

Triggered by "Assign Tech" or "Re-assign" per task row.

- **"Assign Technician"** title for unassigned (`pending`) tasks
- **"Re-assign Technician"** title for already-assigned or failed tasks
- Technician dropdown: filtered to vendor's own active technicians
- Currently assigned technician shown at top (if re-assigning)
- Submit: **"Assign"** (for new) or **"Re-assign"** (for existing)

**Label Logic:**
| Task Status | Button Label | Color |
|-------------|-------------|-------|
| `pending` (no technician) | Assign Tech | Green |
| `assigned` (has technician) | Re-assign | Orange |
| `failed` (no-show) | Re-assign | Orange |

---

### 8.4 Bulk Assign Technician Modal

- Triggered when ≥1 tasks selected in the task table toolbar
- Technician dropdown (vendor's active technicians)
- Confirmation of count: "X tasks will be assigned to this technician"
- Submit: **"Assign"**

---

### 8.5 Technicians (`/vendor/technicians`)

- View and manage vendor's own technician roster
- Columns: Name, Email, Phone, Status
- Create technician modal: Name, Email, Phone
- Technicians created here are available for assignment in the task table

---

### 8.6 Schedule (`/vendor/schedule`)

- Calendar or list view of technician schedules
- Cross-reference task assignments and technician availability
- Upload schedule CSV directly from this page (same modal as in Projects)

---

### 8.7 Billing (`/vendor/billing`)

- Read-only view of billing summaries for the vendor's completed work
- Columns: Project, Period, Installs, Uninstalls, No-Shows, Total, Status
- Status filter: draft, submitted, approved, synced
- Status icons indicate workflow stage
- No submit/approve actions (read-only for vendor)

---

### 8.8 Messages (`/vendor/messages`)

- Project-level message threads (same as internal messaging, scoped to vendor's projects)
- Vendor messages are labeled with `sender_type: vendor`
- Visible to both Motive internal team and the sending vendor

---

## 9. Customer / Fleet Owner Portal

> **Privacy Note:** The customer portal intentionally hides all internal operational data. Technician names, vendor assignments, and internal task IDs are **never exposed** to customer users.

### 9.1 Overview (`/portal/overview`)

**Stat Cards (4):**
- Active Projects — projects currently in progress
- Total Vehicles — fleet size enrolled on the platform
- Tasks Completed — cumulative installation completions
- Completion Rate — % of total tasks completed

**Project Cards (grid):**
- Project name, status badge, completion percentage
- Progress bar (visual)
- Vehicle count (completed / total), task count, target date

---

### 9.2 Vehicles (`/portal/vehicles`)

- Full fleet vehicle list with search and status filtering
- Columns: VIN, Make/Model, Year, Status, Location, Device Status
- No vendor or technician data shown
- Device history/tracking per vehicle

---

### 9.3 Locations (`/portal/locations`)

- List or map view of vehicle locations (city, state, address)
- Location-level contact names and phone numbers
- Location filtering and search
- Request location changes

---

### 9.4 Projects (`/portal/projects`)

- Summary list of customer's projects
- Progress tracking per project (% complete, vehicle count, target date)
- Status badges (active, in_progress, completed, on_hold)
- No task-level operational detail exposed

---

### 9.5 Vehicle Upload (`/portal/upload`)

**Purpose:** Customers upload their vehicle fleet as a CSV to initiate a new installation project.

**Workflow:**
1. Download CSV template
2. Fill in vehicle data in their own systems
3. Upload CSV to the platform
4. Real-time row-by-row validation:
   - Required columns: `vin`, `make`, `model`, `year`, `location_address`, `location_city`, `location_state`, `location_zip`
   - Optional columns: `location_contact_name`, `location_contact_phone`, `uninstall_required`, `color`, `notes`
   - Validation errors surfaced with row number, column name, and error description
5. Preview first 5+ rows with headers
6. Upload button enabled only after validation passes
7. Success confirmation: "X vehicles imported and queued for review"

---

### 9.6 Service Requests (`/portal/service-requests`)

**Purpose:** Customers report issues with installed devices or the installation quality.

**Request Types:** Faulty Device, Improper Installation, Device Not Working, Other
**Priority Levels:** Low, Medium, High, Critical (color-coded badges)
**Statuses:** Open, In Progress, Resolved, Closed

**Request Card Shows:** Type, Priority, Status, Vehicle VIN, Description, Created Date

**Create Request Modal:** Type dropdown, Priority dropdown, Vehicle dropdown, Description textarea

---

### 9.7 Vendors (`/portal/vendors`)

- List of vendor companies assigned to the customer's projects
- Shows: Vendor name, contact name, contact email/phone, region
- No pricing data, technician names, or task-level detail shown
- Read-only informational view

---

### 9.8 Messages (`/portal/messages`)

- Project-level messaging with Motive operations team
- Customer messages labeled with `sender_type: customer`
- Real-time polling for new messages
- Unread message count badges
- Cannot see messages from vendors (only internal ↔ customer thread)

---

### 9.9 Profile (`/portal/profile`)

- Customer organization details
- Contact info management
- Notification preferences

---

## 10. Messaging & Collaboration

### Architecture

- **Scope:** Per-project conversation threads
- **Participants:** Internal ops team, vendor partner managers, customers (each scoped by portal visibility)
- **Storage:** Messages stored with `sender_type` (internal/vendor/customer) and `sender_name`
- **Read Tracking:** `is_read` flag per message; mark-read triggered on thread open
- **Polling:** 10-second interval for new messages in active thread
- **No real-time WebSocket in current implementation** (polling-based)

### Visibility Rules

| Sender Type | Visible To (Internal) | Visible To (Vendor) | Visible To (Customer) |
|-------------|----------------------|--------------------|-----------------------|
| internal | ✅ | ✅ | ✅ |
| vendor | ✅ | ✅ | ❌ |
| customer | ✅ | ❌ | ✅ |

### UI

- Conversation list (left panel): project names with unread badge counts
- Message thread (right panel): auto-scrolls to latest message on open
- Sender type badges color-coded (blue = internal, orange = vendor, green = customer)
- Timestamp shown on each message
- Send input with submit button

---

## 11. Billing & Financial Workflow

### Billing Lifecycle

```
Completed Tasks → [Generate Billing] → draft → submitted → approved → synced_to_coupa
                                                              ↓
                                                          rejected → (fix) → re-submit
```

### Billing Summary

Each billing summary represents a vendor's billable work for a project over a period.

**Fields:**
- Project, Vendor, Period (start/end dates)
- Task counts: install, uninstall, no-show
- Amounts (in cents): install cost, uninstall cost, no-show penalty, total
- Status, Coupa Invoice ID, Coupa PO Number
- Submitted At, Approved At timestamps

### Billing Line Items

Each summary has individual line items, one per completed/failed task:
- Task ID, Vehicle VIN, Task Type, Device Type, Amount (cents), Completion Date

### Pricing

Vendor pricing is configured per device type with effective dates:
- `install_cost_cents` — per install task
- `uninstall_cost_cents` — per uninstall task
- `no_show_cost_cents` — penalty for failed/no-show tasks
- Device types: ELD-400, GPS-200, DASHCAM-X1

### Coupa Integration

- Approved billing summaries can be pushed to Coupa by Finance users (requires `coupa.sync` permission)
- Platform receives Coupa Invoice ID and PO Number back
- Invoice ID stored on billing summary for reconciliation

---

## 12. Audit & Compliance

### Audit Log

Every significant action on the platform is written to the audit log:

| Field | Description |
|-------|-------------|
| `entity_type` | Type of record affected (project, task, billing, user, role, etc.) |
| `entity_id` | ID of the affected record |
| `action` | create / update / delete / status_change / completed / assigned / synced_to_coupa |
| `actor_email` | Email of the user who performed the action |
| `module` | Platform module (projects, billing, rbac, etc.) |
| `changes` | JSON object with `old` and `new` values for updated fields |
| `metadata` | Context-specific data (device serial, rejection reason, permissions added/removed) |
| `ip_address` | IP of the requesting user |
| `created_at` | UTC timestamp |

### Export

- Full audit log exportable as CSV by users with `audit.export` permission
- Filters by action type and module before export

### Retention

- Audit logs are immutable (no update or delete operations)
- Retention policy to be defined by tenant configuration (not yet implemented)

---

## 13. Integrations

### Okta SSO

- **Protocol:** OAuth2 Authorization Code flow
- **Claims Mapped:** email, full_name, user_type, tenant_id
- **Token Handling:** JWT issued by platform after Okta validation; refresh rotation with revocation
- **Bypass:** Demo mode bypasses Okta entirely for evaluation purposes

### Salesforce

- Projects carry a `sf_opportunity_id` field for CRM linking
- Backend module: `salesforce.module.ts`
- Sync direction: Salesforce → MIMP (opportunity data drives project creation)
- Full bi-directional sync to be defined in future phase

### Coupa (Procurement)

- **Trigger:** Manual by Finance user on approved billing summary
- **Direction:** MIMP → Coupa (push invoice)
- **Returns:** Coupa Invoice ID + PO Number stored on billing summary
- **Permission Required:** `coupa.sync`

---

## 14. Data Entities & Relationships

```
Tenant
  └── Customers
  └── Vendors
        └── Technicians
  └── Users (internal / vendor / customer)
  └── Roles ──── Permissions (many-to-many)
  └── Projects
        └── Vehicles
              └── Tasks ──── Technician
                        └── Vendor Assignment
        └── Billing Summaries
              └── Billing Line Items
        └── Messages
        └── Device Pool
  └── Audit Logs
```

### Key Relationships

| Entity | Belongs To | Has Many |
|--------|-----------|----------|
| Project | Customer, Tenant | Vehicles, Tasks, Billing Summaries, Messages |
| Vehicle | Project | Tasks, Device Pool items |
| Task | Vehicle, Project | — |
| Task | (optional) Vendor, Technician | — |
| Billing Summary | Project, Vendor | Billing Line Items |
| Vendor | Tenant | Technicians, Pricing rules, Users |
| User | Tenant | Roles (many-to-many) |

---

## 15. Non-Functional Requirements

### Performance
- Page load: < 2 seconds for all list views under normal load
- API response: < 500ms for standard queries; < 2 seconds for export/bulk operations
- Pagination: All list views paginated (25-50 rows default)

### Security
- All API endpoints require JWT authentication (except `/auth/*`)
- Permission checks enforced server-side on every request
- Tenant isolation enforced at database query level (no cross-tenant data leakage)
- HttpOnly cookies prevent XSS token theft
- Input validation on all API endpoints (NestJS class-validator)
- OWASP Top 10 compliance expected

### Scalability
- Multi-tenant architecture supports unlimited tenants
- Vendor and customer scoping built into data model
- Horizontal scaling supported via stateless JWT authentication

### Availability
- Target: 99.9% uptime for production
- Demo mode operates entirely client-side (no backend dependency)

### Accessibility
- Keyboard navigable UI components
- Color-coded status badges also include text labels (not color-only)
- Form inputs include labels and error messages

### Browser Support
- Chrome 120+, Safari 17+, Firefox 120+, Edge 120+

---

## 16. Demo Mode

### Purpose

Allows the platform to be evaluated, demonstrated, or developed without a live backend or database.

### Activation

Set `NEXT_PUBLIC_DEMO_MODE=true` in `frontend/.env.local` and restart the dev server.

### How It Works

1. Login page shows 4 demo persona buttons (bypasses Okta SSO)
2. Selected persona stored in `localStorage` as `demo_persona`
3. Next.js middleware skips all session validation
4. API client intercepts all requests and routes to the mock handler (`src/lib/mock/handler.ts`)
5. Mock handler returns realistic seed data with 150–350ms simulated latency
6. No backend server required

### Demo Personas

| Persona | Name | Role | Landing Page |
|---------|------|------|--------------|
| Project Manager | Sarah Johnson | ops_manager | `/dashboard` |
| System Admin | Alex Rivera | super_admin | `/dashboard` |
| Vendor Manager | Jordan Patel | vendor_admin (FleetInstalls Pro) | `/vendor/projects` |
| Customer | Sam Chen | customer_admin (Acme Logistics) | `/portal/overview` |

### Seed Data Summary

| Entity | Count |
|--------|-------|
| Tenants | 1 |
| Customers | 3 (Acme Logistics, Summit Transport, Pacific Freight Co.) |
| Vendors | 6 (5 external + 1 Motive Internal Installations) |
| Technicians | 11 |
| Projects | 8 (across all statuses) |
| Vehicles | 40 (with US city locations and VINs) |
| Tasks | ~100+ (multi-task per vehicle, mixed statuses) |
| Device Pool Items | 20 (ELD-400, GPS-200, DASHCAM-X1) |
| Billing Summaries | 6 (draft, submitted, approved, rejected, synced) |
| Audit Logs | 10 |
| Messages | 14 (across 4 project threads) |
| RBAC Roles | 8 |
| Permissions | 37 |
| Users | 8 |

---

## 17. Glossary

| Term | Definition |
|------|-----------|
| **MIMP** | Motive Installation Management Platform |
| **Task** | A single device install or uninstall job for one vehicle |
| **Project** | A collection of vehicles and tasks for a customer |
| **Vendor** | A third-party installation company contracted to perform tasks |
| **Technician** | An individual field worker, either employed by a vendor or by Motive (Internal) |
| **Motive Internal Installations** | Motive's own in-house installation team, managed directly by the Project Manager |
| **VIN** | Vehicle Identification Number — unique identifier for a vehicle |
| **ELD** | Electronic Logging Device — a category of device installed on fleet vehicles |
| **No-Show** | A failed task where the technician could not complete the installation (billed as a penalty) |
| **Billing Summary** | Aggregated invoice for a vendor's work on a project over a period |
| **Coupa** | Motive's procurement platform; billing summaries are synced to Coupa for payment |
| **Salesforce** | CRM platform; projects are linked to Salesforce opportunities |
| **RBAC** | Role-Based Access Control — permissions model governing what each user type can see and do |
| **Tenant** | A top-level organizational unit in the multi-tenant data model |
| **Demo Mode** | A client-side-only operating mode using mock data, requiring no backend infrastructure |
| **Schedule CSV** | A file uploaded by a Vendor Partner Manager mapping Task IDs to technicians and scheduled dates/times |
