# Functional Requirements: Customer Portal Creation
## Motive Installation Management Platform (MIMP)

**Version:** 1.0
**Date:** April 2026
**Status:** Draft
**Scope:** End-to-end lifecycle for provisioning a customer portal — from PS request to live access

---

## Table of Contents

1. [Overview](#1-overview)
2. [Trigger: PS Request](#2-trigger-ps-request)
3. [Account Collection](#3-account-collection)
4. [Portal & Account Provisioning](#4-portal--account-provisioning)
5. [Customer Welcome Email](#5-customer-welcome-email)
6. [Existing Portal — Add Project Flow](#6-existing-portal--add-project-flow)
7. [Internal Admin UI](#7-internal-admin-ui)
8. [Edge Cases & Business Rules](#8-edge-cases--business-rules)
9. [Permissions](#9-permissions)

---

## 1. Overview

Customer portals are provisioned as part of a **pilot project kickoff** initiated by a Professional Services (PS) request. The creation workflow handles two scenarios:

| Scenario | Behavior |
|---|---|
| **New customer** | Create a net-new tenant portal, provision user accounts, and send welcome emails |
| **Existing customer** | Locate the existing portal and associate the new project to it — no new portal or credentials needed |

The workflow is triggered internally by a Motive team member (typically a PS or Operations Manager) and is fully automated from account collection through email delivery.

---

## 2. Trigger: PS Request

### FR-CPC-1: PS Request as Entry Point
A customer portal is only created when a Professional Services request is logged in MIMP. Portal creation cannot be initiated ad hoc outside of a formal PS request.

### FR-CPC-2: PS Request Fields
The PS request must capture the following before portal provisioning can begin:

| Field | Required | Notes |
|---|---|---|
| Customer / Company Name | Yes | Must match Salesforce account name |
| Salesforce Opportunity ID | Yes | Links portal to the originating deal |
| Primary Contact Name | Yes | Point of contact at the customer |
| Primary Contact Email | Yes | Used to seed the first admin account |
| Pilot Project Name | Yes | Name of the first project to be created |
| Target Project Start Date | Yes | Used in welcome email and project record |
| Additional Portal Accounts | No | See Section 3.2 — captured by Sales if needed |
| Requested by (Motive) | Yes | Internal PS or Ops Manager submitting the request |

### FR-CPC-3: Salesforce Link Validation
Before provisioning, the system must validate that the Salesforce Opportunity ID exists and is in an active state. If validation fails, the PS request is blocked with a clear error prompting the submitter to correct the Opportunity ID.

### FR-CPC-4: Duplicate Detection
Before creating a new portal, the system checks whether a portal already exists for the customer. Match criteria: Salesforce Opportunity Account ID or company name (case-insensitive, normalized). If a match is found, the system routes to the **Existing Portal — Add Project** flow (Section 6) instead of creating a new one.

---

## 3. Account Collection

### 3.1 Default: Automated Account from Primary Email

### FR-CPC-5: Auto-Provisioned Primary Account
When a PS request is submitted with a primary contact email, MIMP automatically creates one `customer_admin` account using that email. No manual entry of a username or password by the Motive team is required.

### FR-CPC-6: Credential Generation
- **Username:** The customer's email address (used as the login identifier)
- **Temporary Password:** System-generated, cryptographically random, minimum 16 characters, mixed case + numbers + symbols
- The temporary password is **never stored in plaintext** — only a bcrypt hash is stored
- The customer is required to set a new password on first login (forced password reset flow)

---

### 3.2 Optional: Multiple Accounts via Sales Rep

### FR-CPC-7: Sales-Captured Account List
If the customer requires multiple portal accounts (e.g., regional managers, multiple contacts), the Sales rep captures this information at the time of sale using a structured account request form.

The form collects, per account:

| Field | Required |
|---|---|
| Full Name | Yes |
| Email Address | Yes |
| Role | Yes (`customer_admin` or `customer_viewer`) |
| Department / Title | No |

### FR-CPC-8: Account List Attached to PS Request
The Sales-captured account list is attached to the PS request before provisioning begins. If no list is attached, the system defaults to provisioning a single account from the primary contact email (FR-CPC-5).

### FR-CPC-9: Account Count Limits
A maximum of **10 accounts** may be provisioned at portal creation time. Additional accounts may be added post-creation by the customer's `customer_admin` or by a Motive Administrator.

### FR-CPC-10: Duplicate Email Guard
If any email in the account list already exists in MIMP (across any tenant), provisioning is blocked for that specific entry and a warning is shown to the Motive admin completing the request. Other accounts in the list proceed normally. The admin can resolve by removing the duplicate or updating the email.

---

## 4. Portal & Account Provisioning

### FR-CPC-11: Automated Provisioning on PS Request Approval
Once a PS request is marked **Approved** by an authorized internal user (Administrator or Project Manager), the following steps execute automatically in sequence:

1. **Create tenant record** — A new tenant is created scoped to the customer's company
2. **Create portal accounts** — User records provisioned for each email in the account list, with `customer_admin` or `customer_viewer` role assigned
3. **Create pilot project** — A new project record is created using the Pilot Project Name and Target Start Date from the PS request, linked to the Salesforce Opportunity ID and the new tenant
4. **Associate project to portal** — The pilot project is linked to the customer's tenant so it appears in their portal immediately on first login
5. **Trigger welcome emails** — One email sent per provisioned account (see Section 5)
6. **Log provisioning event** — A system audit event (`provision_customer_portal`) is written with all created entity IDs and the PS request ID as the correlation reference

### FR-CPC-12: Atomic Provisioning
Steps 1–4 above execute as a single atomic transaction. If any step fails, all preceding steps are rolled back and the PS request is returned to a **Provisioning Failed** state with an error summary. The admin is notified and can retry.

### FR-CPC-13: Provisioning Status Tracking
The PS request record tracks provisioning status through the following states:

```
Draft → Submitted → Approved → Provisioning → Active
                                     ↓
                             Provisioning Failed
```

Each state transition is timestamped and logged in the audit trail.

### FR-CPC-14: No Manual Password Distribution
Temporary credentials are **only** distributed via the system-generated welcome email (Section 5). Motive team members must not manually communicate passwords via Slack, email, or any other channel.

---

## 5. Customer Welcome Email

### FR-CPC-15: Welcome Email Trigger
One welcome email is sent per provisioned account immediately after provisioning completes successfully. Emails are sent concurrently; a failure on one account's email does not block others. Failed sends are retried up to 3 times with exponential backoff before being marked as failed.

### FR-CPC-16: Welcome Email Content
The welcome email must include:

| Element | Detail |
|---|---|
| Subject | `Your Motive Installation Portal is Ready — [Company Name]` |
| Greeting | Addressed to the recipient's first name |
| Portal URL | Direct link to `/portal/overview` |
| Username | The recipient's email address |
| Temporary Password | The system-generated temporary password |
| First Login Instruction | Clear prompt to set a new password on first login |
| Project Name | Name of the pilot project now visible in their portal |
| Target Start Date | Expected project start date |
| Support Contact | Motive PS contact name and email from the originating PS request |
| Password Expiry Notice | Temporary password expires in **72 hours** — must be changed before expiry |

### FR-CPC-17: Password Expiry Enforcement
If a customer has not completed first login and changed their password within 72 hours of receiving the welcome email, the temporary password is automatically invalidated. The admin or PS team must trigger a password reset from the Internal Admin UI to re-send credentials.

### FR-CPC-18: Email Delivery Tracking
The system tracks delivery status per welcome email (sent, delivered, bounced, failed). Bounced or failed emails surface as a warning on the PS request record so the Motive team can follow up.

### FR-CPC-19: Resend Welcome Email
An authorized Motive admin can manually resend the welcome email for any individual account from the Internal Admin UI. Each resend generates a new temporary password and resets the 72-hour expiry window. This action is logged in the audit trail.

---

## 6. Existing Portal — Add Project Flow

### FR-CPC-20: Detect Existing Portal
When the PS request duplicate check (FR-CPC-4) identifies a matching existing customer portal, the system displays the existing portal details (company name, tenant ID, number of active accounts, list of existing projects) for the admin to confirm before proceeding.

### FR-CPC-21: Add Project to Existing Portal
The admin confirms the match, and the system creates the new pilot project and associates it with the existing tenant. No new user accounts are provisioned and no welcome email is sent.

### FR-CPC-22: Optional: Notify Existing Users
The admin has the option to trigger a **project notification email** to all `customer_admin` accounts on the existing portal, informing them that a new project has been added. This email is optional — off by default — and the admin must opt in before confirming.

**Project notification email content:**
- Subject: `A new project has been added to your Motive Portal — [Project Name]`
- Body: project name, target start date, portal link, support contact

### FR-CPC-23: No Duplicate Projects
If a project with the same Salesforce Opportunity ID already exists on the portal, the system blocks creation and surfaces a clear error. The admin is shown the existing project record.

---

## 7. Internal Admin UI

### FR-CPC-24: PS Request List View
Accessible at `/admin/ps-requests`. Displays all PS requests with columns:

| Column | Notes |
|---|---|
| Customer Name | |
| Salesforce Opportunity ID | Clickable link |
| Pilot Project Name | |
| Status | Draft / Submitted / Approved / Provisioning / Active / Failed |
| Submitted By | Motive user who created the request |
| Submitted Date | |
| Target Start Date | |
| Actions | Approve, View, Retry (if Failed) |

### FR-CPC-25: PS Request Detail View
Shows all fields from FR-CPC-2, the attached account list (if any), provisioning status per step, welcome email delivery status per account, and full audit history for the request.

### FR-CPC-26: Manual Account Management Post-Provisioning
From the customer's portal admin screen (`/admin/customers/<id>/accounts`), authorized Motive users can:
- Add new user accounts to an existing portal (up to the 10-account limit, or higher with admin override)
- Deactivate existing accounts
- Resend welcome / password reset emails
- Change an account's role between `customer_admin` and `customer_viewer`

All of these actions are logged in the audit trail.

### FR-CPC-27: Role-Based Access to PS Request Workflow

| Action | Admin | Project Manager | Finance | Technician |
|---|:---:|:---:|:---:|:---:|
| Submit PS request | ✓ | ✓ | — | — |
| Approve PS request | ✓ | — | — | — |
| View PS request list | ✓ | ✓ (own requests) | — | — |
| Manage portal accounts | ✓ | — | — | — |
| Resend welcome email | ✓ | ✓ | — | — |

---

## 8. Edge Cases & Business Rules

| Scenario | Behavior |
|---|---|
| Primary contact email bounces on welcome email | PS request flagged with warning; admin notified; no automatic retry beyond 3 attempts |
| Customer tries to log in before project start date | Login succeeds; portal shows project with "Starting [date]" status — no tasks or vehicles visible yet |
| Two PS requests submitted for the same customer simultaneously | Second request blocked at duplicate detection; submitter shown the in-flight first request |
| Sales rep submits account list with a `customer_viewer` as the only account | Blocked — at least one `customer_admin` must be provisioned per portal |
| Customer requests password reset themselves | Standard "Forgot Password" flow on the portal login page; does not require Motive involvement |
| PS request cancelled after provisioning starts | If provisioning is mid-flight, it completes (atomic). If it has not started, the request is voided and no tenant/accounts are created |
| Customer company name differs slightly between Salesforce and the PS request | Admin is shown both names during duplicate check and must manually confirm whether it is the same customer |

---

## 9. Permissions

| Permission | Description |
|---|---|
| `submit_ps_request` | Create and submit a PS request |
| `approve_ps_request` | Approve a PS request to trigger provisioning |
| `view_ps_requests` | View the PS request list and detail views |
| `manage_customer_accounts` | Add, deactivate, or modify customer portal accounts |
| `resend_welcome_email` | Resend welcome or password reset emails to customer accounts |
| `provision_customer_portal` | System-level permission used only by the provisioning service (not assignable to human users) |

---

*Document maintained by Motive Product & Engineering. Questions or change requests should be filed as issues against this repo.*
