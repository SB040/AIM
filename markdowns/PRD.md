# Product Requirements Document
## Motive Installation Management Platform (MIMP)

**Version:** 1.1
**Date:** April 2026
**Status:** Active Development
**Authors:** Motive Product & Engineering

---

## Table of Contents

1. [Product Vision](#1-product-vision)
2. [Success Metrics](#2-success-metrics)
3. [User Personas](#3-user-personas)
4. [Tech Stack & Architecture](#4-tech-stack--architecture)
5. [Authentication & Access Control](#5-authentication--access-control)
6. [Internal Operations Portal](#6-internal-operations-portal)
7. [Vendor Partner Portal](#7-vendor-partner-portal)
8. [Customer Portal](#8-customer-portal)
9. [Messaging](#9-messaging)
10. [Billing & Financial Workflow](#10-billing--financial-workflow)
11. [Audit & Compliance](#11-audit--compliance)
12. [Integrations](#12-integrations)
13. [Data Model](#13-data-model)
14. [Non-Functional Requirements](#14-non-functional-requirements)
15. [Demo Mode](#15-demo-mode)
16. [Known Gaps & Future Work](#16-known-gaps--future-work)
17. [Glossary](#17-glossary)

---

## 1. Product Vision

MIMP is a multi-tenant, role-based SaaS platform that manages the end-to-end lifecycle of fleet telematics device installations and uninstallations. It replaces spreadsheets, email chains, and disconnected tools with a single structured workflow platform connecting three distinct user groups:

- **Motive Internal Operations** — project managers and admins who orchestrate installations
- **Vendor Partners** — third-party installation companies who execute the work
- **Fleet Customers** — companies who own the vehicles and need visibility into progress

Each group has a separate portal with scoped data access, tailored UX, and role-enforced permissions.

---

## 2. Success Metrics

| Metric | Target |
|--------|--------|
| Unassigned tasks at project close | 0% |
| Billing cycle time (completion → Coupa sync) | < 5 business days |
| Customer portal self-service upload adoption | > 80% of new projects |
| No-show rate per vendor | Tracked and visible; accountability baseline established |
| Failed install re-assignment turnaround | < 24 hours |

---

## 3. User Personas

### 3.1 Operations Manager (Internal)

**Demo user:** Sarah Johnson · `ops_manager` · `/dashboard`

Day-to-day project coordinator. Creates and manages projects, monitors task progress, assigns vendors and Motive-internal technicians, reviews billing, and communicates with both vendors and customers.

**Must-haves:**
- Full project lifecycle view (all statuses, all customers)
- Vehicle-level and task-level drill-down per project
- Assign/re-assign vendors and technicians (single and bulk)
- Review and action billing (submit, approve, reject, push to Coupa)
- Export task and audit data as CSV

---

### 3.2 System Administrator (Internal)

**Demo user:** Alex Rivera · `super_admin` · `/dashboard`

All Operations Manager capabilities plus platform configuration.

**Must-haves:**
- Create and manage all user accounts (internal, vendor, customer)
- Configure RBAC: assign permissions to roles, create custom roles
- Access system settings and integration credentials
- Trigger Coupa sync independently of billing workflow

---

### 3.3 Vendor Partner Manager

**Demo user:** Jordan Patel · FleetInstalls Pro · `vendor_admin` · `/vendor/projects`

Manages their organization's technicians and scheduled installations. Does not plan schedules on-platform; exports task lists, plans offline, and uploads completed schedules back.

**Must-haves:**
- View all tasks assigned to their vendor across all projects
- Export task list as CSV for offline scheduling
- Upload completed schedule CSV (Task ID → Technician, Date, Time)
- Manage own technician roster
- Mark tasks as **No Show** with a required reason
- View own billing summaries and payment status (read-only)

---

### 3.4 Vendor Technician (Field)

**Role:** `vendor_technician` · `/vendor/my-tasks`

Executes installs and uninstalls in the field. Needs a mobile-friendly, low-friction interface.

**Must-haves:**
- Personalized task list filtered to their assignments
- Task detail: vehicle info, device specs, location, contact
- Mark task complete with device serial, VIN confirmation, health check
- Mark task as No Show with reason (if unable to execute)
- Weekly schedule view

**Nice-to-haves (future):**
- Push notifications for new assignments
- Offline-first support with sync-on-reconnect
- Estimated drive times between task locations

---

### 3.5 Customer / Fleet Owner

**Demo user:** Sam Chen · Acme Logistics · `customer_admin` · `/portal/overview`

Fleet owner or logistics coordinator with full visibility into their installation program, without exposure to internal operational detail.

**Must-haves:**
- Overview dashboard: active projects, vehicle count, completion rate
- Upload vehicle fleet via CSV to initiate a project
- Track project progress and vehicle-level device status
- Submit and track service requests (faulty devices, improper installs)
- Message Motive operations team per project
- View assigned vendor companies (name and contact only — no pricing or technician data)

---

## 4. Tech Stack & Architecture

### Frontend

| Concern | Choice |
|---------|--------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS + custom component library |
| Components | Button, Modal, Card, DataTable, StatusBadge, Badge, Select, Input, Pagination, PageHeader |
| Icons | Lucide React |
| Auth session | NextAuth.js (CredentialsProvider wrapping backend JWT) |
| Data fetching | Custom hooks: `useApi`, `usePaginatedApi`, `useMutation` |

### Backend

| Concern | Choice |
|---------|--------|
| Framework | NestJS 10 (TypeScript, modular) |
| Database | PostgreSQL via `pg` + Kysely query builder |
| Migrations | Custom runner (`database/runner.ts`) — plain `.sql` files, idempotent |
| Auth | Okta OIDC (full flow backend-side) + own JWT (HttpOnly cookie) |
| Validation | `class-validator` + `class-transformer` |
| File uploads | Multer |
| Email | Nodemailer |
| Docs | Swagger at `/api/docs` (dev only) |

### API Contract

- Base: `/api/v1/...`
- Standard response envelope:
```json
{ "data": [...], "meta": { "page": 1, "limit": 25, "total": 100, "total_pages": 4 } }
```
- All list endpoints support `?page=`, `?limit=`, `?sort_by=`, `?sort_order=`, `?search=`

### Port Allocation

| Service | Port |
|---------|------|
| Frontend (Next.js) | 3000 |
| Backend (NestJS) | 5001 |

> Port 5001 used to avoid macOS AirPlay Receiver on 5000.

---

## 5. Authentication & Access Control

### 5.1 Auth Flow

1. User visits `/login`
2. Clicks "Sign in with Okta" → redirected to Okta authorization endpoint
3. Okta returns authorization code → backend exchanges for tokens
4. Backend issues own JWT + refresh token, set as `HttpOnly` cookies
5. NextAuth CredentialsProvider calls `/api/v1/auth/me` to hydrate the client session
6. Refresh token rotation on every request; revoked on logout

**Demo mode** bypasses Okta entirely — persona selected on login page, stored in `localStorage`.

### 5.2 Middleware Routing

Next.js Edge Middleware enforces portal routing on every request:

| Path | Required |
|------|----------|
| `/dashboard/*`, `/admin/*` | Internal user session |
| `/vendor/*` | Vendor user session |
| `/portal/*` | Customer user session |
| `/login`, `/auth/*` | Public |

### 5.3 Multi-Tenancy

- All core entities carry `tenant_id`
- `TenantGuard` on every backend controller injects tenant from JWT
- Vendor users additionally scoped by `vendor_id`
- Customer users additionally scoped by `customer_id`
- Cross-tenant queries blocked at the database query layer

### 5.4 Roles

#### Internal
| Role | Key Capabilities |
|------|-----------------|
| `super_admin` | Everything, including admin configuration |
| `ops_manager` | Projects, tasks, vendors, billing, audit |
| `ops_coordinator` | Task creation and assignment only |
| `finance` | Billing view, submit, approve, Coupa sync |

#### Vendor
| Role | Key Capabilities |
|------|-----------------|
| `vendor_admin` | Manage technicians, view/act on assigned projects and tasks, upload schedules, mark no-shows |
| `vendor_technician` | View and complete own assigned tasks, mark no-shows |

#### Customer
| Role | Key Capabilities |
|------|-----------------|
| `customer_admin` | Full customer portal (overview, vehicles, projects, service requests, messages, upload) |

### 5.5 Permissions Catalog

| Module | Permission | Roles |
|--------|-----------|-------|
| Projects | `view_projects` | All except customer |
| Projects | `create_project` | ops_manager, super_admin |
| Projects | `edit_project` | ops_manager, super_admin |
| Projects | `delete_project` | super_admin |
| Vehicles | `view_vehicles` | All |
| Vehicles | `upload_vehicles` | ops_manager, super_admin, customer_admin |
| Tasks | `view_tasks` | All |
| Tasks | `create_task` | ops_manager, super_admin, ops_coordinator |
| Tasks | `assign_task` | ops_manager, super_admin, ops_coordinator |
| Tasks | `complete_task` | vendor_admin, vendor_technician |
| Tasks | `mark_no_show` | vendor_admin, vendor_technician |
| Tasks | `download_tasks_csv` | ops_manager, super_admin, vendor_admin |
| Tasks | `upload_schedule` | vendor_admin |
| Vendors | `view_vendors` | Internal roles |
| Vendors | `create_vendor` | ops_manager, super_admin |
| Vendors | `edit_vendor` | ops_manager, super_admin |
| Technicians | `view_technicians` | Internal roles, vendor roles |
| Technicians | `create_technician` | ops_manager, super_admin, vendor_admin |
| Billing | `view_billing` | Internal roles, vendor roles |
| Billing | `submit_billing` | ops_manager, super_admin, finance |
| Billing | `approve_billing` | super_admin, finance |
| Billing | `sync_to_coupa` | super_admin, finance |
| Audit | `view_audit_log` | Internal roles |
| Audit | `export_audit_log` | ops_manager, super_admin, finance |
| Admin | `manage_users` | super_admin |
| Admin | `manage_roles` | super_admin |
| Admin | `manage_settings` | super_admin |

---

## 6. Internal Operations Portal

### 6.1 Dashboard Home (`/dashboard`)

**KPI Tiles (4):**
- Active Projects (status `active` or `in_progress`)
- Vehicles in Pipeline (not yet completed)
- Completion Rate (% tasks done, with trend vs prior period)
- Pending Billing (summaries in `draft` or `submitted`)

**Alert Banner:** Shown when failed installs, unassigned tasks, or on-hold projects exist. Each alert links to the relevant filtered view.

**Needs Attention Section:**
- Failed installs → `/dashboard/tasks?status=failed`
- Unassigned tasks → tasks with no vendor
- Overdue in-progress tasks
- Pending billing approvals

**Charts:**
- Project health: status distribution across all projects
- Task pipeline: stacked volume by status across active projects

**Recent Completions:** Last 5 completed tasks (VIN, device, vendor, completion date)

---

### 6.2 Projects (`/dashboard/projects`)

**List columns:** Name, Customer, Status, Progress bar (completed/total tasks), Vehicles (completed/total), Target Date (red if overdue)

**Filters:** Status dropdown, text search (name or customer)

**Create Project modal fields:** Name, Customer, Start Date, Target Completion Date, Notes

---

### 6.3 Project Detail (`/dashboard/projects/[id]`)

#### Summary Bar

6 stat cells (borderless): Status · Progress % · Vehicles (done/total) · Tasks (done/total) · No Shows (red if >0) · Target Date

#### Tasks Tab

Vehicle-grouped expandable table.

**Parent row (per vehicle):**
- Expand chevron · Checkbox (disabled if no assignable tasks) · VIN (mono) · Year Make Model · Task count badge · Progress bar

**Child task row (when expanded):**
- Checkbox · Task ID (TSK-XXXX, mono) · Device type · Vendor (or "Unassigned") · Technician (or "—") · Status badge · Scheduled date · Context action button

**Action button logic:**

| Task Status | Button | Color |
|-------------|--------|-------|
| `pending` | Assign | Blue |
| `assigned` or `failed` | Re-assign | Orange |
| `completed`, `in_progress`, `scheduled`, `no_show`, `cancelled` | Hidden | — |

**Status filter pills:** All · Pending · Assigned · Scheduled · In Progress · Completed · Failed · No Show

**Toolbar:** Filters (vendor, device type) · Expand All / Collapse All · Bulk Assign (appears when ≥1 task selected)

**Single Assign Modal:**
- Vendor dropdown (required)
- If **Motive Internal Installations** selected: Technician dropdown + Scheduled Date + Scheduled Time → "Assign & Schedule"
- If external vendor selected: info note that vendor will handle scheduling → "Assign to Vendor"
- Re-assign context: shows current assignment at top

**Bulk Assign Modal:**
- Count of selected tasks
- Vendor dropdown
- Same Motive Internal vs external branching as single assign

#### Vendors Tab

Per-vendor breakdown: assigned/completed/pending/failed/in_progress task counts + estimated costs.

#### Timeline Tab

Audit trail of all changes to the project (status changes, assignments, completions, no-shows).

#### Billing Tab

Billing summaries linked to this project with submit/approve/reject/sync actions.

---

### 6.4 Vehicles (`/dashboard/vehicles`)

**List columns:** VIN · Make/Model · Year · Status · Location (city, state) · Project

**Vehicle Detail (`/dashboard/vehicles/[id]`):** Task history, installed device serials, location details.

---

### 6.5 Tasks (`/dashboard/tasks`)

**List columns:** VIN · Type badge · Device Code · Serial · Vendor · Technician · Status · Scheduled Date

**Filters:** Status dropdown · Type (install/uninstall) · Search by VIN or serial

**Actions:** Export CSV

---

### 6.6 Vendors (`/dashboard/vendors`)

**List:** All vendor orgs with active/inactive status, region, contact.

**Vendor Detail (`/dashboard/vendors/[id]`):**

| Section | Content |
|---------|---------|
| Info | Contact name, email, phone, region, active toggle |
| Technicians | Roster with add technician modal |
| Pricing | Device type × cost matrix (install / uninstall / no-show per device type, with effective dates) |
| Performance | Task completion count, reliability score, no-show rate |

---

### 6.7 Technicians (`/dashboard/technicians`)

**Columns:** Name · Email · Phone · Vendor · Status · Last Active

**Filters:** Vendor, Status, name search

**Create modal:** Name, Email, Phone, Vendor assignment

---

### 6.8 Billing (`/dashboard/billing`)

**List columns:** Project · Vendor · Period · Installs · Uninstalls · No-Shows · Total · Status · Coupa Invoice ID

**Billing Detail Modal:**
- Line items: Task ID, VIN, Type, Device, Amount, Completion Date
- Status-driven actions:
  - `draft` → Submit
  - `submitted` → Approve / Reject (reject requires reason)
  - `approved` → Sync to Coupa
  - `synced` → Read-only (Coupa Invoice ID + PO Number shown)

---

### 6.9 Audit Log (`/dashboard/audit`)

**Columns:** Timestamp · Module · Action · Entity Type · Entity ID · Actor Email

**Filters:** Action type, Module

**Export:** CSV (requires `export_audit_log` permission)

---

### 6.10 Admin

#### Users (`/admin/users`)

Columns: Name · Email · User Type · Roles · Status · Last Login

User detail modal: edit role assignments, activate/deactivate.

#### RBAC (`/admin/rbac`)

Two-panel layout: Role list (left) + Permission editor (right).
- Permission editor grouped by module with checkbox toggles
- Create Role modal: name, description, seed permissions
- All RBAC changes written to audit log

#### Settings (`/admin/settings`)

Integration credentials (Okta, Coupa, Salesforce) and tenant-level config.

---

## 7. Vendor Partner Portal

### 7.1 Projects & Tasks (`/vendor/projects`)

Accordion-style project list scoped to the vendor's assigned projects.

**Collapsed project row:** Name · Customer · Status badge · Task breakdown (total / done / failed / pending / unassigned techs)

**Expanded task table columns:** Task ID · VIN · Vehicle · Type · Device · Technician · Scheduled · Status · Action

**Action button logic:**

| Task Status | Button | Color |
|-------------|--------|-------|
| `pending` | Assign Tech | Green |
| `assigned` | Re-assign | Orange |
| `failed` / `no_show` | Re-assign | Orange |
| `completed`, `in_progress`, `scheduled`, `cancelled` | Hidden | — |

**Status pills:** All · Pending · Assigned · Scheduled · In Progress · Completed · Failed · No Show

**Project toolbar:**
- Export Tasks CSV (Task ID, VIN, Vehicle, Device, Type, Location, Status, Scheduled Date, Technician, Notes)
- Upload Schedule

### 7.2 No-Show Marking

Available to `vendor_admin` and `vendor_technician` for any active task.

**Trigger:** AlertTriangle button in the task row actions column.

**No-Show Modal:**
- Warning banner: "This will incur a no-show charge based on current vendor pricing."
- Required reason textarea
- Submit: "Mark No-Show" (danger button)

**On submit:**
- Task status transitions to `no_show`
- `no_show_reason` stored on task record
- No-show cost snapshot taken from current `vendor_pricing.no_show_cost_cents`
- Record inserted into `no_shows` table
- Task row updates immediately; action buttons disappear
- No-show reflected in Project Manager's project detail view (No Shows counter, No Show filter pill)

### 7.3 Schedule Upload Modal

1. Download CSV template (columns: `task_id`, `technician_name`, `scheduled_date`, `scheduled_time`, `notes`)
2. Fill in externally
3. Upload CSV → platform validates headers, previews first 5 rows
4. On confirmation: updates all matching tasks with technician and schedule
5. Changes immediately visible to Motive Project Manager

**Required columns:** `task_id`, `technician_name`, `scheduled_date`
**Optional columns:** `scheduled_time`, `notes`

### 7.4 Assign/Re-assign Tech Modal

- Technician dropdown (filtered to vendor's own active technicians)
- Re-assign context: shows currently assigned technician at top
- Bulk variant: shows task count, single technician dropdown

### 7.5 Technicians (`/vendor/technicians`)

Manage own roster. Columns: Name · Email · Phone · Status.

Create modal: Name, Email, Phone.

### 7.6 Schedule (`/vendor/schedule`)

Calendar/list view of technician schedules cross-referencing task assignments. Schedule upload accessible from here.

### 7.7 Billing (`/vendor/billing`)

Read-only view of own billing summaries.

Columns: Project · Period · Installs · Uninstalls · No-Shows · Total · Status

No submit/approve actions (read-only for vendor).

### 7.8 Messages (`/vendor/messages`)

Project-level threads scoped to vendor's assigned projects. Vendor messages visible to internal team, not to customer.

---

## 8. Customer Portal

> **Privacy rule:** Customer portal never exposes technician names, vendor operational detail, internal task IDs, or pricing data.

### 8.1 Overview (`/portal/overview`)

Stat cards: Active Projects · Total Vehicles · Tasks Completed · Completion Rate

Project cards grid: name, status badge, progress bar, vehicle/task counts, target date.

### 8.2 Vehicles (`/portal/vehicles`)

Full fleet list with search and status filtering.

Columns: VIN · Make/Model · Year · Status · Location · Device Status

No vendor or technician data shown.

### 8.3 Locations (`/portal/locations`)

Vehicle locations (city, state, address) with contact names and phones. Location filtering, search, and change requests.

### 8.4 Projects (`/portal/projects`)

Summary list: progress %, vehicle count, target date, status badge. No task-level operational detail.

### 8.5 Vehicle Upload (`/portal/upload`)

**Purpose:** Upload fleet CSV to initiate a new project.

**Required columns:** `vin`, `make`, `model`, `year`, `location_address`, `location_city`, `location_state`, `location_zip`

**Optional columns:** `location_contact_name`, `location_contact_phone`, `uninstall_required`, `color`, `notes`

**Workflow:**
1. Download CSV template
2. Fill in fleet data
3. Upload → row-by-row validation (row number, column, error description)
4. Preview first 5+ rows
5. Upload enabled only after validation passes
6. Success: "X vehicles imported and queued for review"

### 8.6 Service Requests (`/portal/service-requests`)

**Types:** Faulty Device · Improper Installation · Device Not Working · Other

**Priority levels:** Low · Medium · High · Critical (color-coded)

**Statuses:** Open · In Progress · Resolved · Closed

**Create modal:** Type, Priority, Vehicle (dropdown), Description

### 8.7 Vendors (`/portal/vendors`)

Read-only list of vendor companies assigned to the customer's projects.

Shows: name, contact name, email, phone, region. No pricing, no technician names.

### 8.8 Messages (`/portal/messages`)

Project-level messaging with Motive operations team. Customer messages visible to internal team only; vendor messages not visible to customer.

### 8.9 Profile (`/portal/profile`)

Organization details, contact info, notification preferences.

---

## 9. Messaging

### Architecture

- Scope: per-project conversation threads
- Storage: `sender_type` (internal / vendor / customer) + `sender_name` on each message
- Read tracking: `is_read` flag per message; marked read on thread open
- Polling: 10-second interval (no WebSocket in current implementation)

### Visibility Rules

| Sent by | Internal sees | Vendor sees | Customer sees |
|---------|:---:|:---:|:---:|
| internal | ✅ | ✅ | ✅ |
| vendor | ✅ | ✅ | ❌ |
| customer | ✅ | ❌ | ✅ |

### UI

- Left panel: project conversation list with unread badge counts
- Right panel: thread, auto-scrolls to latest on open
- Sender type badges: blue (internal) · orange (vendor) · green (customer)
- Timestamp per message

---

## 10. Billing & Financial Workflow

### Lifecycle

```
Completed/No-Show Tasks
        ↓
  [Generate Billing]
        ↓
      draft
        ↓ Submit
    submitted
     ↓       ↓
  Approve   Reject (requires reason)
     ↓            ↓
  approved    back to draft
     ↓
 Sync to Coupa
     ↓
   synced  ←→ Coupa Invoice ID + PO Number stored
```

### Billing Summary Fields

- Project, Vendor, Period (start/end dates)
- Task counts: install, uninstall, no-show
- Amounts (cents): install cost, uninstall cost, no-show penalty, total
- Status, Coupa Invoice ID, Coupa PO Number, submitted_at, approved_at

### Pricing Per Vendor × Device Type

| Cost Type | Field |
|-----------|-------|
| Install | `install_cost_cents` |
| Uninstall | `uninstall_cost_cents` |
| No-Show penalty | `no_show_cost_cents` |

Effective dates supported for pricing schedule changes.

Device types: `ELD-400`, `GPS-200`, `DASHCAM-X1`

---

## 11. Audit & Compliance

### Audit Log Fields

| Field | Description |
|-------|-------------|
| `entity_type` | project / task / billing / user / role / etc. |
| `entity_id` | Affected record ID |
| `action` | create / update / delete / status_change / completed / assigned / no_show / synced_to_coupa |
| `actor_email` | Performing user |
| `module` | Platform module |
| `changes` | `{ old: {...}, new: {...} }` JSON diff |
| `metadata` | Context data (serial number, rejection reason, permissions changed) |
| `ip_address` | Requestor IP |
| `created_at` | UTC timestamp |

### Rules

- Immutable — no updates or deletes
- Every significant state change writes an entry
- RBAC changes also written to audit log
- Export as CSV (filtered by action type and module)

---

## 12. Integrations

### Okta SSO

- Protocol: OAuth2 Authorization Code
- Claims mapped: email, full_name, user_type, tenant_id
- Refresh token rotation with revocation on logout
- Demo mode bypasses Okta

### Salesforce

- Projects carry `sf_opportunity_id`
- Current: SF → MIMP (opportunity data drives project creation)
- Future: full bidirectional sync

### Coupa (Procurement)

- Direction: MIMP → Coupa (push invoice on approved billing)
- Requires `sync_to_coupa` permission
- Returns: Invoice ID + PO Number stored on billing summary
- Trigger: manual by Finance user

---

## 13. Data Model

```
Tenant
  ├── Customers
  ├── Vendors
  │     └── Technicians
  │     └── Vendor Pricing (per device type × effective date)
  ├── Users (internal / vendor / customer)
  ├── Roles ──── Permissions (many-to-many via role_permissions)
  ├── Projects
  │     ├── Vehicles
  │     │     └── Tasks
  │     │           ├── Vendor Assignment
  │     │           └── No-Show Record (one per task, immutable cost snapshot)
  │     ├── Billing Summaries
  │     │     └── Billing Line Items
  │     ├── Messages
  │     └── Device Pool
  └── Audit Logs
```

### Key Constraints

- All entities: `tenant_id` (multi-tenancy), `deleted_at` (soft delete)
- Tasks: one-per-vehicle-per-device-type; state machine enforced
- No-shows: `no_shows` table, cost snapshot at time of creation (immutable)
- Billing: `no_show_cost_cents` on vendor pricing; no-show count and cost on billing summary

### Task State Machine

```
pending → assigned → scheduled → in_progress → completed
                                              → failed
                                              → no_show
pending/assigned/failed → cancelled
```

---

## 14. Non-Functional Requirements

### Performance

| Metric | Target |
|--------|--------|
| List view load | < 2s under normal load |
| Standard API response | < 500ms |
| Export / bulk operations | < 2s |
| Default pagination | 25 rows |

### Security

- All endpoints require JWT except `/auth/*` and `/health`
- Permission checks enforced server-side on every endpoint
- Tenant isolation at the database query layer (no cross-tenant leakage)
- HttpOnly cookies (XSS-resistant token storage)
- Input validation via class-validator on all endpoints
- OWASP Top 10 compliance

### Scalability

- Stateless JWT → horizontal scaling ready
- Multi-tenant data model supports unlimited tenants
- Vendor/customer scoping built into the data model, not application logic

### Reliability

- Production target: 99.9% uptime
- Database: connection pooling (min 2, max 10, configurable)
- Graceful shutdown hooks on NestJS app

### Accessibility

- Color-coded badges include text labels (not color-only signals)
- Form inputs include labels and error messages
- Keyboard-navigable UI components

### Browser Support

Chrome 120+ · Safari 17+ · Firefox 120+ · Edge 120+

---

## 15. Demo Mode

**Activation:** `NEXT_PUBLIC_DEMO_MODE=true` in `frontend/.env.local`

**How it works:**
1. Login page shows 4 persona buttons — bypasses Okta
2. Selected persona stored in `localStorage` as `demo_persona`
3. Next.js middleware skips all session checks
4. API client intercepts all requests → routes to `src/lib/mock/handler.ts`
5. Mock handler returns seed data with 150–350ms simulated latency
6. No backend required

**Demo personas:**

| Persona | Name | Role | Landing |
|---------|------|------|---------|
| Project Manager | Sarah Johnson | ops_manager | `/dashboard` |
| System Admin | Alex Rivera | super_admin | `/dashboard` |
| Vendor Manager | Jordan Patel | vendor_admin (FleetInstalls Pro) | `/vendor/projects` |
| Customer | Sam Chen | customer_admin (Acme Logistics) | `/portal/overview` |

**Seed data:**

| Entity | Count |
|--------|-------|
| Tenants | 1 |
| Customers | 3 (Acme Logistics, Summit Transport, Pacific Freight Co.) |
| Vendors | 6 (5 external + Motive Internal Installations) |
| Technicians | 11 |
| Projects | 8 (all statuses represented) |
| Vehicles | 40 (US city locations, real-format VINs) |
| Tasks | ~100 (multi-task per vehicle, mixed statuses including no_show) |
| No-Show tasks | 3 (task indices 5, 19, 27 — with reasons) |
| Device Pool | 20 items (ELD-400, GPS-200, DASHCAM-X1) |
| Billing Summaries | 6 (draft, submitted, approved, rejected, synced) |
| Audit Logs | 10 |
| Messages | 14 across 4 project threads |
| RBAC Roles | 8 |
| Permissions | 37 |
| Users | 8 |
| Dashboard stats | `tasks_by_status` includes `no_show: 3` |

---

## 16. Known Gaps & Future Work

### Vendor Technician Mobile App

The `vendor_technician` persona is defined in the BRD and RBAC but has no dedicated mobile-first UI. The current implementation covers the vendor manager experience. A mobile-optimized task list and completion flow for field technicians is deferred.

**Required:**
- Mobile-first layout at `/vendor/my-tasks`
- Quick-complete flow (serial scan, VIN confirm, health check)
- No-show marking on mobile
- Daily/weekly schedule view
- Push notifications
- Offline sync

### Salesforce Bidirectional Sync

Currently only SF → MIMP (project creation from opportunity). Full status sync back to Salesforce is not implemented.

### Audit Log Retention Policy

Immutable logs are stored indefinitely. Tenant-configurable retention policy is not yet implemented.

### Real-Time Messaging

Messaging is polling-based (10s interval). WebSocket or SSE upgrade is deferred.

### No-Show Reason Dropdown

Currently the no-show reason is a free-text field. A standardized reason dropdown (with free-text "other") would improve reporting and no-show analytics.

### Billing Auto-Generation

Billing summaries are currently generated manually. Automated generation triggered on project completion is not implemented.

### Customer Upload → Project Auto-Create

Vehicle upload currently queues vehicles for review. Automatic project creation on upload confirmation is not implemented.

---

## 17. Glossary

| Term | Definition |
|------|-----------|
| **MIMP** | Motive Installation Management Platform |
| **Task** | A single device install or uninstall job for one vehicle |
| **Project** | A collection of vehicles and tasks for a customer engagement |
| **Vendor** | A third-party installation company contracted by Motive |
| **Technician** | An individual field worker — either a vendor employee or Motive Internal |
| **Motive Internal Installations** | Motive's own in-house install team, managed directly by the Project Manager |
| **VIN** | Vehicle Identification Number — unique per vehicle |
| **ELD** | Electronic Logging Device — a telematics device category |
| **No-Show** | A task where the technician could not execute the installation; incurs a penalty charge and requires a reason |
| **No-Show Reason** | Free-text explanation recorded at time of marking (e.g. "Vehicle not at location") |
| **Billing Summary** | Aggregated vendor invoice for a project period (install + uninstall + no-show costs) |
| **Billing Line Item** | One row per completed or no-show task within a billing summary |
| **Coupa** | Motive's procurement platform; approved billing summaries are pushed here for payment |
| **Salesforce** | CRM; projects are linked to SF opportunity IDs |
| **RBAC** | Role-Based Access Control |
| **Tenant** | Top-level org unit in the multi-tenant data model |
| **Demo Mode** | Client-side evaluation mode using mock data — no backend required |
| **Schedule CSV** | File uploaded by vendor manager mapping Task IDs → technicians + dates |
| **Device Pool** | Pre-allocated devices assigned to a project, matched to tasks on completion |
