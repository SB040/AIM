# No-Show Feature Requirements
## Motive Installation Management Platform (MIMP)

**Version:** 1.0
**Date:** April 2026
**Status:** Active Development

---

## 1. Definition

A **no-show** occurs when an assigned technician cannot execute a scheduled installation or uninstallation at the customer site. It results in:

- The task transitioning to the terminal `no_show` status
- A billing penalty charge snapshotted from vendor pricing at the time of marking
- A mandatory reason recorded for accountability and reporting
- The affected vehicle requiring re-scheduling before the project can complete

---

## 2. Actors

| Actor | Can Mark No-Show | Scope |
|-------|:---:|-------|
| `vendor_admin` | ✅ | Any task assigned to their vendor org in an eligible state |
| `vendor_technician` | ✅ | Only tasks directly assigned to them in an eligible state |
| `ops_manager` | ❌ | Cannot mark — only the responsible vendor may report |
| `super_admin` | ❌ | Cannot mark — only the responsible vendor may report |
| `ops_coordinator` | ❌ | Cannot mark |
| `customer_admin` | ❌ | Cannot mark; sees only customer-safe status |

**Rationale:** No-show is an event reported by the responsible party. Internal users cannot mark it on behalf of a vendor — this preserves accountability and ensures the vendor owns the record.

The system records `reported_by` (user ID + email) on every `no_shows` table entry at creation.

---

## 3. Eligible States (State Machine)

### FR-NS-SM-01
A task may only be marked as no-show from the following states:
- `assigned`
- `scheduled`
- `in_progress`

Marking no-show on a task in any other state (`pending`, `completed`, `failed`, `cancelled`, `no_show`) must be blocked with a clear error: *"Cannot mark no-show on a task with status '{status}'"*.

### FR-NS-SM-02
`no_show` is a **terminal state**. A no-show task cannot be directly transitioned to any other status. Re-installation requires re-assigning the existing task (which transitions it back to `assigned`) rather than creating a new task.

### FR-NS-SM-03
Full task state machine:

```
pending → assigned → scheduled → in_progress → completed
                                              → failed
                                              → no_show ← (terminal, re-assignable)
pending / assigned / scheduled / in_progress / failed / no_show → cancelled
```

### FR-NS-SM-04
When a task is marked no-show, both the parent vehicle's status and the parent project's completion statistics (completed_tasks, completed_vehicles, completion %) must be recalculated immediately.

---

## 4. Reason Requirements

### FR-NS-REASON-01
Marking a no-show requires selecting a **reason category** from the predefined list below. The field is mandatory — submission must be blocked if none is selected.

### FR-NS-REASON-02 — Predefined Reason Categories

| Value | Display Label |
|-------|--------------|
| `vehicle_not_at_location` | Vehicle not at location |
| `no_site_access` | Gate locked / no site access |
| `driver_refused` | Driver refused installation |
| `incorrect_address` | Incorrect address provided |
| `vehicle_not_accessible` | Vehicle not accessible / in use |
| `technician_could_not_reach` | Technician unable to reach site |
| `other` | Other |

### FR-NS-REASON-03
When `other` is selected, an **Additional Details** free-text field becomes **mandatory**. For all other categories, the field is optional but always visible.

### FR-NS-REASON-04
The reason category and additional details are stored immutably on the `no_shows` record. They must never be editable after submission.

---

## 5. Cost & Billing

### FR-NS-COST-01
At the moment of no-show creation, the system snapshots `no_show_cost_cents` and `currency` from the vendor's **active pricing record** (`effective_to IS NULL`, ordered by `effective_from DESC`) for the relevant device type. This snapshot is immutable — future pricing changes do not retroactively affect recorded costs.

### FR-NS-COST-02
If no pricing record exists for the vendor at time of marking: cost defaults to `0`, a warning is logged, and the no-show is still recorded.

### FR-NS-COST-03
The no-show cost is included in the vendor's billing summary under `no_show_cost_cents` and increments `no_show_count`.

### FR-NS-COST-04
The No-Show Modal must display the applicable penalty amount **before** the vendor submits, pulled from the current pricing record for the task's device type. Format: *"A no-show charge of $25.00 will be applied based on your current pricing agreement."*

---

## 6. Audit Trail

### FR-NS-AUDIT-01
Every no-show marking writes an audit log entry:

| Field | Value |
|-------|-------|
| `action` | `no_show` |
| `entity_type` | `task` |
| `entity_id` | task ID |
| `actor_email` | user who marked it |
| `module` | `tasks` |
| `metadata` | `{ reason_category, reason_details, cost_cents, vendor_id, technician_id }` |

### FR-NS-AUDIT-02
The audit log entry is visible on the project **Timeline tab** in the internal portal, attributed to the vendor user who marked it.

---

## 7. Vendor Partner Portal

### 7.1 `/vendor/tasks` — My Tasks List

**FR-NS-V-01:** Every task row in an eligible state (`assigned`, `scheduled`, `in_progress`) shows a No-Show action button (AlertTriangle icon). Completed, cancelled, and no-show tasks show no action buttons.

**FR-NS-V-02:** The No-Show Modal contains:
- Context header: VIN · device type · task type
- Cost warning banner: *"A no-show charge of $X.XX will be applied."* (fetched from pricing)
- **Reason Category** dropdown — required, predefined list (FR-NS-REASON-02)
- **Additional Details** textarea — mandatory when `other` selected, optional otherwise
- Cancel + "Mark No-Show" (danger) buttons
- Submit blocked until reason category is selected (and details filled when required)

**FR-NS-V-03:** On success: task row immediately shows yellow `no_show` badge; action buttons disappear.

**FR-NS-V-04:** Status filter dropdown includes **"No Show"** option.

---

### 7.2 `/vendor/projects` — Projects & Tasks Accordion

**FR-NS-V-05:** Collapsed project summary row shows no-show count alongside completed/failed/pending. Format: `{n} no-show` in amber, only when count > 0.

**FR-NS-V-06:** The task table inside an expanded project includes a No-Show action button per eligible task row (same modal as FR-NS-V-02).

**FR-NS-V-07:** Status filter pills inside expanded project include a **"No Show"** pill.

**FR-NS-V-08:** Tasks in `no_show` status show a **"Re-assign"** button (orange) in the actions column, allowing the vendor to schedule a new technician. Re-assigning a no-show transitions the task back to `assigned` and updates the technician; the original `no_shows` record is preserved.

---

### 7.3 `/vendor/billing`

**FR-NS-V-09:** Billing summary list shows `no_show_count` and no-show cost for each summary.

---

## 8. Internal Operations Portal

### 8.1 `/dashboard` — Dashboard Home

**FR-NS-I-01:** The **Needs Attention** panel includes a no-show row when `tasks_by_status.no_show > 0`. The row links to `/dashboard/tasks?status=no_show`. Severity: warning (amber).

**FR-NS-I-02:** The **Task Pipeline** chart includes `no_show` as a status bar alongside others (it is already included since `tasks_by_status` contains `no_show: 3` in seed data).

---

### 8.2 `/dashboard/projects/[id]` — Project Detail

**FR-NS-I-03:** The project summary bar stat cell is labelled **"No Shows"** (not "Failed") and counts tasks with `status = 'no_show'`. Highlighted red when count > 0.

**FR-NS-I-04:** Tasks tab status filter pills include a **"No Show"** pill (amber colour token).

**FR-NS-I-05:** Tasks in `no_show` status are **assignable** — `isAssignable` includes `no_show`. The action button shows **"Re-assign"** (orange). Re-assigning a no-show task resets it to `assigned` with the new vendor/technician.

**FR-NS-I-06:** In the expanded child task row, tasks with `no_show` status display the reason below the status badge:
```
No-Show Reason: Gate locked / no site access
Additional Details: Driver arrived but could not access the depot.
```
Displayed as read-only muted text; hidden for non-no-show tasks.

**FR-NS-I-07:** The **Timeline tab** includes an entry for every no-show event: timestamp · task ID · VIN · vendor name · reason category · reporting user.

---

### 8.3 `/dashboard/vendors/[id]` — Vendor Detail

**FR-NS-I-08:** The vendor **Performance section** shows:
- Total no-show count (all time)
- No-show rate: `no_shows / total_assigned_tasks` as %
- No-shows in last 30 days

**FR-NS-I-09:** No-show rate is factored into the vendor reliability score.

---

### 8.4 `/dashboard/tasks` — Global Task List

**FR-NS-I-10:** Status filter dropdown includes **"No Show"**.

**FR-NS-I-11:** CSV export includes a `no_show_reason` column for `no_show` tasks.

---

### 8.5 `/dashboard/billing` — Billing

**FR-NS-I-12:** Billing list shows `no_show_count` and `no_show_cost` columns. Billing detail modal line items include no-show entries.

---

## 9. Customer Portal

> **Privacy rule:** The customer portal must never expose the words "no-show", vendor names, technician names, or any internal reason for why an installation did not occur.

**FR-NS-C-01:** When a vehicle has one or more tasks in `no_show` status and no subsequent `completed` task, the vehicle's displayed status must be **"Re-scheduling Required"** in all customer portal views. The raw `no_show` status is never surfaced.

**FR-NS-C-02:** A vehicle in "Re-scheduling Required" must be visually highlighted with an amber indicator (e.g. amber left border or badge) to draw customer attention without exposing the reason.

**FR-NS-C-03:** No-show tasks do **not** count toward project completion percentage. The completion % only advances when tasks reach `completed`.

**FR-NS-C-04:** The project milestone tracker must not advance past **"In Progress"** while any vehicle remains in "Re-scheduling Required" status.

**FR-NS-C-05:** The customer may submit a Service Request for a vehicle in "Re-scheduling Required" status. The Service Request type must include **"Installation Not Completed"** to cover this scenario.

**FR-NS-C-06:** The customer portal must not display no-show reason categories, additional details, vendor names, or technician names under any circumstance.

---

## 10. Re-Assignment After No-Show

**FR-NS-R-01:** Re-assigning a `no_show` task transitions it back to `assigned`, clears `scheduled_date`, and updates `vendor_id` and/or `technician_id`. The original `no_shows` record is **not modified**.

**FR-NS-R-02:** The Project Manager can re-assign a no-show task to any vendor (including a different one or Motive Internal) via the same single-assign modal used for `pending`/`failed` tasks.

**FR-NS-R-03:** The Vendor Partner Manager can re-assign the technician on a no-show task within their own org from `/vendor/projects`.

**FR-NS-R-04:** Re-assignment of a no-show task writes an audit entry with `action: 'assigned'` and `metadata.prior_status: 'no_show'`.

---

## 11. Customer No-Show Visibility

> **Scope:** Customer portal only. No internal reasons, vendor names, or technician names are ever exposed.

### FR-NS-CV-01 — Per-Project No-Show List
The customer portal project detail view (`/portal/projects/[id]`) must include a **No-Show Events** tab or section that lists every no-show event recorded against the project's vehicles. Each row displays:

| Column | Value shown to customer |
|--------|------------------------|
| Vehicle | VIN (last 8 chars masked if desired) |
| Location | Site/address as recorded on the task |
| No-Show Date | Date the no-show was marked |
| Reason | Customer-safe label (see FR-NS-CV-02) |
| Status | Scheduling status of the vehicle (`Re-scheduling Required` / `Rescheduled` / `Completed`) |

### FR-NS-CV-02 — Customer-Safe Reason Labels
The internal `reason_category` is mapped to a customer-facing label. The mapping is:

| Internal `reason_category` | Customer-facing label |
|----------------------------|-----------------------|
| `vehicle_not_at_location` | Vehicle was not at the scheduled location |
| `no_site_access` | Site was not accessible at the scheduled time |
| `driver_refused` | Installation was not possible at this visit |
| `incorrect_address` | Scheduled location could not be confirmed |
| `vehicle_not_accessible` | Vehicle was unavailable at the scheduled time |
| `technician_could_not_reach` | Installation could not be completed as scheduled |
| `other` | Installation could not be completed as scheduled |

Internal `reason_details` (free-text) must **never** be displayed in the customer portal.

### FR-NS-CV-03 — Project-Level No-Show Summary
The customer project overview card/header shows:
- Total no-show count for the project (e.g. `3 missed visits`)
- A link/button to the No-Show Events tab

### FR-NS-CV-04 — Vehicle-Level No-Show Count
In the vehicle list view, each vehicle row that has at least one no-show and no subsequent `completed` task shows `{n} missed visit(s)` in amber alongside the "Re-scheduling Required" status.

---

## 12. Customer No-Show Billing Visibility

### FR-NS-CB-01 — Billing Tab / Section
The customer portal project detail view includes a **Billing** tab (or sub-section within No-Show Events) that lists billing information for each no-show event once a billing case has been created (FR-NS-SFDC-01).

Each billing row includes:

| Field | Description |
|-------|-------------|
| Vehicle | VIN |
| No-Show Date | Date the no-show was marked |
| Billing Status | `Pending`, `Invoiced`, `Paid`, `Credited`, `Waived` |
| Billed Amount | Amount charged (or `$0.00` if credited/waived) |
| Invoice Number | Salesforce / billing system invoice reference |
| Invoice Status | `Draft`, `Sent`, `Due`, `Overdue`, `Paid` |
| Paid Amount | Amount already received |
| Due Date | Payment due date from the invoice |

### FR-NS-CB-02 — Billing Status State Machine

```
Pending → Invoiced → Paid
        → Credited  (no-show fee waived after invoicing)
        → Waived    (no billing case raised or case voided before invoicing)
```

### FR-NS-CB-03 — Credit / Waive Display
When a no-show is credited or waived (FR-NS-SFDC-04), the billing row shows:
- Billing Status: `Credited` or `Waived`
- A credit line item is visible alongside the original billed amount, netting to `$0.00` customer liability
- The reason for credit/waive is **not** displayed in the customer portal

### FR-NS-CB-04 — Billing Visibility Gate
Billing information is only shown once a SFDC billing case has been created (FR-NS-SFDC-01). Before a case exists, the row shows `Pending` with no invoice details. A global banner reads: *"A billing review is in progress for missed visit(s) on this project. You will be notified when an invoice is issued."*

---

## 13. Customer POC Notification on No-Show

### FR-NS-NOTIF-01 — Trigger
Immediately when a task transitions to `no_show` status, the system sends an automated notification to the **primary Point of Contact** (`customer_poc_email`) recorded on the project.

### FR-NS-NOTIF-02 — Notification Content
The notification (email) must include all of the following:

| Element | Details |
|---------|---------|
| Subject | `[Motive] Missed Installation Visit — {VIN} · {Project Name}` |
| Vehicle | VIN |
| Location | Site address as recorded on the task |
| Scheduled Date | Date the installation was originally scheduled |
| No-Show Date | Date the no-show was recorded |
| Customer-safe reason | Mapped label from FR-NS-CV-02 |
| Fee notice | *"A missed-visit fee may apply in accordance with your service agreement."* |
| T&Cs link | Link to Motive's Terms & Conditions (configurable URL) |
| Dispute guidance | *"If you have questions or wish to dispute this charge, please contact your Motive account manager or email [billing@motive.com](mailto:billing@motive.com)."* |
| Next steps | *"Our team will contact you shortly to reschedule the installation."* |

### FR-NS-NOTIF-03 — Recipient Fallback
If `customer_poc_email` is not set on the project, the notification is sent to all users with `customer_admin` role in the customer's organisation. If no such users exist, the event is logged and a warning is raised in the internal portal Needs Attention panel.

### FR-NS-NOTIF-04 — Notification Record
Every notification sent is recorded in an `notifications` log (or audit log entry with `action: 'no_show_notification_sent'`) so the PM can verify delivery status from the project Timeline tab.

### FR-NS-NOTIF-05 — No Duplicate Notifications
If the same task is re-assigned and subsequently marked no-show again, a fresh notification is sent for the new no-show event. Each event generates exactly one notification.

---

## 14. SFDC Billing Case (PM Portal)

### FR-NS-SFDC-01 — Create Billing Case
From the internal project detail page (`/dashboard/projects/[id]`), a **Project Manager** (`ops_manager` role) can create a Salesforce billing case for a no-show event. The action is available via a **"Create Billing Case"** button in the no-show task row actions or the project Timeline entry.

Required fields captured in the portal before case creation:

| Field | Notes |
|-------|-------|
| No-show task reference | Pre-filled, read-only |
| Billed amount | Pre-filled from `no_show_cost_cents`; editable |
| Notes to customer | Optional free-text, surfaced on the invoice |

### FR-NS-SFDC-02 — Case Creation Outcome
On successful SFDC case creation:
- The billing case ID is stored on the `no_shows` record (`sf_billing_case_id`)
- Billing status transitions from `Pending` → `Invoiced`
- The customer's primary POC receives a notification (FR-NS-SFDC-03)
- An audit log entry is written: `action: 'billing_case_created'`, `metadata: { sf_case_id, amount_cents, task_id, vendor_id }`

### FR-NS-SFDC-03 — Customer Billing Notification
When a billing case is created, the system sends the customer POC an email:

| Element | Content |
|---------|---------|
| Subject | `[Motive] Missed Visit Invoice — {Project Name}` |
| Body | Confirms a charge is being raised; includes billed amount, invoice reference (once available), and due date |
| Dispute path | Same as FR-NS-NOTIF-02 |

### FR-NS-SFDC-04 — Credit / Waive Flow
A PM may credit or waive a no-show billing case **after** the billing case exists. The PM must:
1. Select **"Credit / Waive"** from the billing case row actions
2. Choose type: `Credit` (post-invoice adjustment) or `Waive` (void before payment)
3. Enter a **mandatory reason** (free-text, minimum 10 characters)

On submission:
- A credit line item is added to the SFDC billing case
- The `no_shows` record is updated: `credit_reason`, `credited_by`, `credited_at`
- Billing status transitions: `Invoiced → Credited` or `Pending/Invoiced → Waived`
- The customer still receives the original billing notification (FR-NS-SFDC-03) and the **credit notification** (FR-NS-SFDC-05)
- The customer-visible billing row shows both the original charge and the credit, netting to `$0.00`

### FR-NS-SFDC-05 — Customer Credit Notification
When a credit or waive is applied, the customer POC receives a follow-up email:

| Element | Content |
|---------|---------|
| Subject | `[Motive] Missed Visit Charge Update — {Project Name}` |
| Body | States that the previously notified charge has been credited in full; shows net amount owed as `$0.00`; advises no action required |

The PM's internal credit reason is **not** included in the customer notification.

### FR-NS-SFDC-06 — Permissions
| Action | Role |
|--------|------|
| Create billing case | `ops_manager` only |
| Credit / waive | `ops_manager` only |
| View billing case status | `ops_manager`, `super_admin` |
| Customer billing visibility | `customer_admin` (via portal, FR-NS-CB-01) |

---

## 15. Implementation Gap Tracker

| # | Gap | File | FR |
|---|-----|------|----|
| 1 | Backend blocks `assigned` state from no-show (only `scheduled`/`in_progress` allowed) | `tasks.service.ts:317` | FR-NS-SM-01 |
| 2 | No-show modal uses free-text reason, no predefined categories | `vendor/tasks/page.tsx:231` | FR-NS-REASON-01/02/03 |
| 3 | No-show cost not shown in modal before submission | `vendor/tasks/page.tsx:226` | FR-NS-COST-04 |
| 4 | No-show button missing from `/vendor/projects` task table | `vendor/projects/page.tsx` | FR-NS-V-06 |
| 5 | No-show pill missing from `/vendor/projects` status pills | `vendor/projects/page.tsx:14` | FR-NS-V-07 |
| 6 | No-show count missing from collapsed project summary row | `vendor/projects/page.tsx:208` | FR-NS-V-05 |
| 7 | Re-assign button not shown for `no_show` tasks in vendor/projects | `vendor/projects/page.tsx:167` | FR-NS-V-08 |
| 8 | Internal dashboard missing no-show Needs Attention row | `dashboard/page.tsx:113` | FR-NS-I-01 |
| 9 | `isAssignable` in project detail excludes `no_show` | `projects/[id]/page.tsx:294` | FR-NS-I-05 |
| 10 | Re-assign label/colour not applied to `no_show` tasks in project detail | `projects/[id]/page.tsx:610` | FR-NS-I-05 |
| 11 | No-show reason not shown in expanded task row (project detail) | `projects/[id]/page.tsx:597` | FR-NS-I-06 |
| 12 | Customer portal shows raw `no_show` status / no amber highlight | `portal/projects/page.tsx` | FR-NS-C-01/02 |
| 13 | Mock handler ignores reason_category, returns stale shape | `mock/handler.ts:286` | FR-NS-REASON-02 |
| 14 | Seed-data no-show tasks use free-text reason, no category field | `mock/seed-data.ts:250` | FR-NS-REASON-02 |
| 15 | Customer portal has no No-Show Events tab/section | `portal/projects/[id]/page.tsx` | FR-NS-CV-01 |
| 16 | Customer portal has no Billing tab for no-show billing info | `portal/projects/[id]/page.tsx` | FR-NS-CB-01 |
| 17 | No automated POC notification on no-show creation | `tasks.service.ts` | FR-NS-NOTIF-01 |
| 18 | No SFDC billing case creation UI in project detail | `projects/[id]/page.tsx` | FR-NS-SFDC-01 |
| 19 | No credit/waive flow in billing case UI | `projects/[id]/page.tsx` | FR-NS-SFDC-04 |
| 20 | `no_shows` table missing `sf_billing_case_id`, `credit_reason`, `credited_by`, `credited_at` columns | `migrations/` | FR-NS-SFDC-02/04 |
