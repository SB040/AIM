# Functional Requirements: Audit Logs
## Motive Installation Management Platform (MIMP)

**Version:** 1.0
**Date:** April 2026
**Status:** Draft
**Scope:** Audit Log feature requirements per portal

---

## Table of Contents

1. [Overview](#1-overview)
2. [Common Audit Log Behavior](#2-common-audit-log-behavior)
3. [Internal Operations Portal](#3-internal-operations-portal)
4. [Vendor Partner Portal](#4-vendor-partner-portal)
5. [Customer Portal](#5-customer-portal)
6. [Permissions Matrix](#6-permissions-matrix)
7. [Audit Event Catalog](#7-audit-event-catalog)

---

## 1. Overview

The Audit Log captures every significant system action — who did what, to which record, and when — to support compliance, dispute resolution, and operational accountability. Each portal exposes a scoped view of the audit log relevant to that user group's data access rights.

**Design Principles:**
- Audit records are **append-only and immutable** (no UPDATE or DELETE permitted at the database level)
- Every mutation carries full **before/after state snapshots** as JSON
- Actor context is always captured: user ID, email, actor type (`user` | `system` | `api`), IP address, and user agent
- Audit log access is **read-only** for all roles — no portal user may alter or suppress log entries

---

## 2. Common Audit Log Behavior

These requirements apply to the audit log across all portals unless a portal section overrides them.

### 2.1 Log Entry Structure

Each audit log entry exposes:

| Field | Description |
|---|---|
| Timestamp | UTC datetime of the action |
| Actor | Display name + email of the user (or "System" for automated events) |
| Action | Human-readable description of what happened |
| Module | Functional area (Projects, Tasks, Billing, Users, etc.) |
| Entity | Type and name/ID of the affected record (e.g., "Task #1042 — VIN: 1HGBH41JXMN109186") |
| Before State | Collapsed JSON snapshot of the record prior to the change |
| After State | Collapsed JSON snapshot of the record after the change |
| Correlation ID | Unique request ID for cross-service tracing |

### 2.2 Viewing a Log Entry

- Clicking a log row expands a **detail drawer** showing full before/after state diff with changed fields highlighted
- The diff view renders as a **two-column side-by-side comparison** (before | after), with changed fields highlighted in amber and new/removed fields in green/red respectively
- Deep-linked URLs are supported (e.g., `/audit?entry=<id>`) so entries can be shared internally

### 2.3 Pagination & Performance

- Default page size: 25 entries per page; user-selectable up to 100
- Queries must return in under 2 seconds for date ranges up to 90 days
- Infinite scroll is not used; explicit pagination controls are required for auditability

### 2.4 Filters

All portals provide the following filters unless restricted by role:

| Filter | Type |
|---|---|
| Date range | Date picker (from / to); defaults to last 30 days |
| Module | Multi-select dropdown |
| Action type | Multi-select dropdown |
| Actor | Search-by-name typeahead |
| Entity type | Dropdown |
| Entity search | Free-text search on entity name or ID |

---

## 3. Internal Operations Portal

Accessible at `/dashboard/audit` and `/admin/audit`.

### 3.1 Roles with Access

| Role | Access Level |
|---|---|
| Administrator | Full audit log — all modules, all actors, all tenants within scope |
| Finance | Billing and financial modules only |
| Project Manager | Projects, Tasks, Vehicles, Messaging modules only |
| Technician | No access |

### 3.2 Administrator

#### FR-INT-ADM-1: Full Audit Log View
Administrators can view the complete audit log for their tenant. No module or actor restrictions apply.

#### FR-INT-ADM-2: Cross-Module Filtering
Administrators can filter by any module: Projects, Tasks, Billing, Users, Vendors, Vehicles, Devices, Integrations (Salesforce, Coupa), Messaging, and System.

#### FR-INT-ADM-3: Actor Type Filter
Administrators can filter by actor type: `user`, `system`, or `api`, to distinguish human actions from automated or integration-triggered events.

#### FR-INT-ADM-4: User Management Audit
Administrators can view all user lifecycle events: creation, deactivation, role assignments, and permission changes. These entries are only visible to Administrators.

#### FR-INT-ADM-5: Integration Event Log
Administrators can view Salesforce and Coupa sync events, including payload summaries, success/failure status, and retry attempts.

#### FR-INT-ADM-6: Export
Administrators can export the filtered audit log as a **CSV file**. The export must include all visible columns plus the full before/after state JSON. Export is scoped to the active filter set; exporting unfiltered logs beyond 90 days requires an explicit confirmation prompt.

#### FR-INT-ADM-7: Audit Log for Audit Log
All exports and admin access to audit entries are themselves logged (action: `export_audit_log`, `view_audit_entry`) to maintain a complete chain of custody.

---

### 3.3 Finance

#### FR-INT-FIN-1: Billing Audit View
Finance users can view audit events scoped to the Billing module only: billing summary creation, line item changes, submission, approval, rejection, and Coupa sync events.

#### FR-INT-FIN-2: Billing Summary Drill-Down
From any Billing Summary record, a "View Audit History" link opens the audit log pre-filtered to that specific billing summary entity.

#### FR-INT-FIN-3: Immutability Verification
Finance users can verify that a billing summary's line items have not been altered after submission by comparing the captured `after_state` snapshot on the submission event against the current record. A visual indicator ("Verified: no changes since submission" or "Warning: record state mismatch") is shown on the billing summary detail page.

#### FR-INT-FIN-4: Export
Finance users can export the billing-scoped audit log as CSV for inclusion in accounting records and external audits.

---

### 3.4 Project Manager

#### FR-INT-PM-1: Project & Task Audit View
Project Managers can view audit events for Projects, Tasks, Vehicles, and Messaging modules, scoped to projects they are assigned to.

#### FR-INT-PM-2: Task History Timeline
On each Task detail page, an embedded "Activity" tab shows the audit history for that task in a chronological timeline format (no filter UI required — it is pre-filtered to that task's entity ID).

#### FR-INT-PM-3: Project-Level Activity Feed
On each Project detail page, a "Activity" tab aggregates all audit events across every entity belonging to that project (tasks, vehicles, messages, location change requests), sorted newest-first.

#### FR-INT-PM-4: No Export for Project Managers
Project Managers cannot export the audit log. Export is restricted to Administrator and Finance roles.

---

## 4. Vendor Partner Portal

Accessible at `/vendor/audit`.

### 4.1 Roles with Access

| Role | Access Level |
|---|---|
| Vendor Manager | Scoped to their vendor organization's actions |
| Vendor Technician | No access |

### 4.2 Vendor Manager

#### FR-VEN-MGR-1: Vendor-Scoped Audit View
Vendor Managers can view audit events where the actor belongs to their vendor organization, or where the affected entity is a task assigned to their organization. They cannot view audit events initiated by Motive internal users.

#### FR-VEN-MGR-2: Task Action History
For each task assigned to their vendor, the Vendor Manager can view a read-only history of: task acceptance, technician assignment, status transitions (in-progress → completed / no-show), and any field updates (device serial captured, notes added).

#### FR-VEN-MGR-3: Technician Activity Log
Vendor Managers can view a per-technician activity summary — a filtered view of the audit log showing actions taken by each technician in their organization. This supports accountability and dispute resolution.

#### FR-VEN-MGR-4: Billing Submission Audit
Vendor Managers can view the audit trail for billing summaries they have submitted: when they were created, submitted, and the Motive Finance response (approved/rejected with timestamp and actor). They cannot see internal Motive billing discussions or Coupa sync details.

#### FR-VEN-MGR-5: No-Show Audit
No-show records are immutable once created. Vendor Managers can view the audit entry for each no-show event including the technician who marked it, the timestamp, and the reason provided.

#### FR-VEN-MGR-6: No Export
Vendor Managers cannot export the audit log.

---

## 5. Customer Portal

Accessible at `/portal/audit` (Customer Admin only).

### 5.1 Roles with Access

| Role | Access Level |
|---|---|
| Customer Admin | Scoped to their fleet's project and vehicle events |
| Customer Viewer | No access |

### 5.2 Customer Admin

#### FR-CUS-ADM-1: Project Activity Feed
Customer Admins can view a project-scoped activity feed showing high-level events relevant to their fleet. This is a **curated subset** of the audit log — internal operational details (vendor assignments, billing, technician names, device serials) are hidden.

**Visible event types for Customer Admins:**

| Event | Description |
|---|---|
| Project created | Project opened for their organization |
| Project status changed | e.g., In Progress → Completed |
| Vehicle added / removed | Vehicle added to or removed from the project |
| Task completed | Installation or uninstallation confirmed complete (vehicle VIN shown, no technician name) |
| Task no-show | A scheduled appointment was missed (no vendor details shown) |
| Location change request submitted | Customer-initiated request logged |
| Location change request approved / rejected | Motive response with timestamp |
| Message sent | Inbound/outbound messages in project thread |
| Vehicle upload | Bulk vehicle upload event with file name and count |

#### FR-CUS-ADM-2: Vehicle-Level History
From any vehicle record, Customer Admins can view that vehicle's installation history: all task completions and no-shows across projects, with timestamps and task type (install / uninstall). Device serial numbers and technician identities are **not** shown.

#### FR-CUS-ADM-3: Privacy Guardrails
The following data is **never** visible to Customer Admins in the audit log:
- Technician names, IDs, or contact information
- Vendor names or organization details
- Device serial numbers or inventory data
- Billing amounts, line items, or financial summaries
- Internal Motive user identities
- Before/after state JSON (raw state snapshots are not exposed to customers)

#### FR-CUS-ADM-4: No Export
Customer Admins cannot export the audit log.

#### FR-CUS-ADM-5: No Filters on Actor
Because actor identities are hidden, Customer Admins cannot filter by actor. Available filters are limited to: date range, event type, and vehicle (VIN or name).

---

## 6. Permissions Matrix

| Permission | Admin | Project Manager | Finance | Technician | Vendor Manager | Vendor Technician | Customer Admin | Customer Viewer |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `view_audit_log` | ✓ | ✓ (scoped) | ✓ (billing) | — | ✓ (scoped) | — | ✓ (curated) | — |
| `export_audit_log` | ✓ | — | ✓ (billing) | — | — | — | — | — |
| `view_audit_entry_detail` | ✓ | ✓ (scoped) | ✓ (billing) | — | ✓ (scoped) | — | — | — |
| `view_integration_audit` | ✓ | — | ✓ (billing) | — | — | — | — | — |
| `view_user_mgmt_audit` | ✓ | — | — | — | — | — | — | — |

---

## 7. Audit Event Catalog

The following events must be captured by the audit interceptor and tagged with the appropriate module.

### Projects Module
| Action Key | Trigger |
|---|---|
| `create_project` | New project created |
| `update_project` | Project fields updated |
| `change_project_status` | Project status transitions |
| `assign_vendor_to_project` | Vendor linked to project |
| `remove_vendor_from_project` | Vendor unlinked from project |
| `close_project` | Project marked closed |

### Tasks Module
| Action Key | Trigger |
|---|---|
| `create_task` | Task auto-generated from vehicle requirement |
| `assign_task` | Task assigned to technician |
| `accept_task` | Vendor accepts task |
| `start_task` | Task marked in-progress |
| `complete_task` | Task marked completed with device serial |
| `mark_no_show` | Task marked as no-show |
| `reopen_task` | Task reopened after completion |
| `update_task` | Task fields updated |

### Billing Module
| Action Key | Trigger |
|---|---|
| `create_billing_summary` | Billing summary generated |
| `update_billing_line_item` | Line item modified |
| `submit_billing_summary` | Vendor submits billing summary |
| `approve_billing_summary` | Finance approves billing summary |
| `reject_billing_summary` | Finance rejects with reason |
| `sync_to_coupa` | Billing pushed to Coupa |
| `coupa_sync_failed` | Coupa sync error (system actor) |

### Vehicles Module
| Action Key | Trigger |
|---|---|
| `upload_vehicles` | Bulk vehicle import |
| `add_vehicle` | Single vehicle added |
| `update_vehicle` | Vehicle record updated |
| `remove_vehicle` | Vehicle removed from project |
| `approve_location_change` | Location change request approved |
| `reject_location_change` | Location change request rejected |

### Users & Access Module
| Action Key | Trigger |
|---|---|
| `create_user` | User provisioned |
| `deactivate_user` | User deactivated |
| `assign_role` | Role granted to user |
| `revoke_role` | Role removed from user |
| `login` | Successful SSO login |
| `logout` | Explicit logout |

### Integrations Module
| Action Key | Trigger |
|---|---|
| `salesforce_sync_inbound` | SF opportunity data pulled |
| `salesforce_sync_outbound` | Project data pushed to SF |
| `coupa_invoice_created` | Coupa invoice record created |

### System Module
| Action Key | Trigger |
|---|---|
| `export_audit_log` | Audit log exported |
| `view_audit_entry` | Individual audit entry opened |
| `task_auto_generated` | Batch task generation run |

---

*Document maintained by Motive Product & Engineering. Questions or change requests should be filed as issues against this repo.*
