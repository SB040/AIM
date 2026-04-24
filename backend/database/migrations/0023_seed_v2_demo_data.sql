-- =============================================================================
-- 0023: Seed — Demo data for V2 features
--
-- Builds on 0017 (which seeded users + 1 vendor + 1 customer):
--   * Adds 2 more PM users so Sarah can be an IL with direct reports
--   * 2 demo projects with kickoff/forecast/SLA metadata + assignees
--   * Vehicles + tasks + 1 stale no-show (>24h) so SLA-at-risk is non-empty
--   * 1 Work Order with vendor assigned + Coupa PO approved
--   * 1 billing summary in pushed_to_coupa state (so customer invoice view is non-empty)
--   * 1 escalation, 1 scope amendment, 1 active permission grant
--   * 2 documents + signature requests for the customer admin
--   * 2 service requests (one open, one in_progress) + 1 reply
--   * 1 fleet_sync_log entry with sample fleet vehicles to link
--   * In-app notifications for each user
-- =============================================================================

-- ─── Additional internal users (PMs that report to Sarah, the IL) ─────────────

INSERT INTO users (id, tenant_id, okta_user_id, email, full_name, user_type, is_active)
VALUES
  ('00000000-0000-0000-0000-000000000305',
   '00000000-0000-0000-0000-000000000001',
   'dev|maya.patel', 'maya.patel@motive.dev', 'Maya Patel', 'internal', true),
  ('00000000-0000-0000-0000-000000000306',
   '00000000-0000-0000-0000-000000000001',
   'dev|jamie.lee', 'jamie.lee@motive.dev', 'Jamie Lee', 'internal', true)
ON CONFLICT (okta_user_id) DO NOTHING;

-- Both new PMs get the project_manager role.
INSERT INTO user_roles (user_id, role_id, tenant_id) VALUES
  ('00000000-0000-0000-0000-000000000305',
   '00000000-0000-0000-0000-000000000011',
   '00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000306',
   '00000000-0000-0000-0000-000000000011',
   '00000000-0000-0000-0000-000000000001')
ON CONFLICT DO NOTHING;

-- Sarah becomes the team lead. Maya + Jamie are her direct reports.
UPDATE users SET is_team_lead = true
 WHERE id = '00000000-0000-0000-0000-000000000301';

UPDATE users SET manager_id = '00000000-0000-0000-0000-000000000301'
 WHERE id IN (
   '00000000-0000-0000-0000-000000000305',
   '00000000-0000-0000-0000-000000000306'
 );

-- ─── Two demo projects with V2 metadata ──────────────────────────────────────

INSERT INTO projects (
  id, tenant_id, customer_id, sf_opportunity_id, sf_opportunity_name,
  name, description, status, priority, sla_date,
  kickoff_date, forecasted_end_date, site_name, site_address,
  total_vehicles, total_tasks, completed_tasks, completion_pct,
  assignee_id, sla_at_risk, sla_at_risk_reason,
  created_by, activated_at
) VALUES
  -- Project 400: active, on time, owned by Maya (Sarah's report)
  ('00000000-0000-0000-0000-000000000400',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000200',
   'OPP-2041', 'Acme Logistics — Q2 ProInstall',
   'PROJ-ACME-2026-04', 'ProInstall rollout across three Acme sites (240 vehicles).',
   'in_progress', 'high', (CURRENT_DATE + INTERVAL '30 days')::date,
   (CURRENT_DATE - INTERVAL '14 days')::date,
   (CURRENT_DATE + INTERVAL '21 days')::date,
   'Acme — Houston DC', '4500 Acme Way, Houston TX 77001',
   3, 4, 1, 25.00,
   '00000000-0000-0000-0000-000000000305',
   true, 'overdue_tasks, stale_no_show',
   '00000000-0000-0000-0000-000000000302', NOW() - INTERVAL '12 days'),
  -- Project 401: on hold, owned by Sarah herself
  ('00000000-0000-0000-0000-000000000401',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000200',
   'OPP-2042', 'Acme Logistics — Phoenix expansion',
   'PROJ-ACME-2026-05', 'Phoenix DC dashcam expansion. On hold pending customer site readiness.',
   'on_hold', 'normal', (CURRENT_DATE + INTERVAL '60 days')::date,
   NULL, (CURRENT_DATE + INTERVAL '90 days')::date,
   'Acme — Phoenix DC', '901 Phoenix Blvd, Phoenix AZ 85001',
   0, 0, 0, 0.00,
   '00000000-0000-0000-0000-000000000301',
   false, NULL,
   '00000000-0000-0000-0000-000000000302', NULL)
ON CONFLICT (id) DO NOTHING;

-- Stamp the on-hold project with a status reason + status_changed_at
UPDATE projects
   SET status_reason = 'Acme dock area not ready — customer requested 2-week pause.',
       status_changed_at = NOW() - INTERVAL '5 days',
       status_changed_by = '00000000-0000-0000-0000-000000000301'
 WHERE id = '00000000-0000-0000-0000-000000000401';

-- Pin a status_reason on the active project too (carrying P-06 trail).
UPDATE projects
   SET status_changed_at = NOW() - INTERVAL '12 days',
       status_changed_by = '00000000-0000-0000-0000-000000000305'
 WHERE id = '00000000-0000-0000-0000-000000000400';

-- ─── Vendor assignment on project 400 ─────────────────────────────────────────

INSERT INTO vendor_assignments (
  id, project_id, vendor_id, tenant_id, scope_notes, assigned_by
) VALUES (
  '00000000-0000-0000-0000-000000000420',
  '00000000-0000-0000-0000-000000000400',
  '00000000-0000-0000-0000-000000000100',
  '00000000-0000-0000-0000-000000000001',
  'Houston DC, ~100 vehicles',
  '00000000-0000-0000-0000-000000000305'
) ON CONFLICT (project_id, vendor_id) DO NOTHING;

-- ─── Vehicles for project 400 (3 demo vehicles, valid VINs) ──────────────────

INSERT INTO vehicles (
  id, tenant_id, project_id, customer_id,
  vin, make, model, year, license_plate,
  location_name, location_address, status, original_row, created_by
) VALUES
  ('00000000-0000-0000-0000-000000000430',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000400',
   '00000000-0000-0000-0000-000000000200',
   '1FTFW1ET5DFC10312', 'Ford', 'F-150', 2022, 'TX-ACM-001',
   'Acme — Houston DC', '4500 Acme Way, Houston TX 77001',
   'completed', '{"source":"seed"}'::jsonb,
   '00000000-0000-0000-0000-000000000304'),
  ('00000000-0000-0000-0000-000000000431',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000400',
   '00000000-0000-0000-0000-000000000200',
   '1FTFW1ET5DFC10313', 'Ford', 'F-150', 2022, 'TX-ACM-002',
   'Acme — Houston DC', '4500 Acme Way, Houston TX 77001',
   'in_progress', '{"source":"seed"}'::jsonb,
   '00000000-0000-0000-0000-000000000304'),
  ('00000000-0000-0000-0000-000000000432',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000400',
   '00000000-0000-0000-0000-000000000200',
   '1FTFW1ET5DFC10314', 'Ford', 'F-150', 2022, 'TX-ACM-003',
   'Acme — Houston DC', '4500 Acme Way, Houston TX 77001',
   'pending', '{"source":"seed"}'::jsonb,
   '00000000-0000-0000-0000-000000000304')
ON CONFLICT (vin) DO NOTHING;

-- ─── Work Order on project 400 (vendor assigned, PO approved) ────────────────

INSERT INTO work_orders (
  id, tenant_id, project_id, vendor_id,
  code, name, scope_notes, site_name, site_address,
  target_start_date, target_end_date,
  vehicle_count, task_count, completed_tasks,
  status, status_changed_at,
  coupa_po_number, coupa_po_status,
  coupa_drafted_at, coupa_approved_at,
  created_by
) VALUES (
  '00000000-0000-0000-0000-000000000500',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000400',
  '00000000-0000-0000-0000-000000000100',
  'WO-ACME-04-01', 'Acme Houston DC — install batch 1',
  'GPS_TRACKER + DASHCAM on Houston batch.',
  'Acme — Houston DC', '4500 Acme Way, Houston TX 77001',
  (CURRENT_DATE - INTERVAL '10 days')::date,
  (CURRENT_DATE + INTERVAL '14 days')::date,
  3, 4, 1, 'po_approved',
  NOW() - INTERVAL '8 days',
  'PO-COUPA-3041', 'approved',
  NOW() - INTERVAL '10 days', NOW() - INTERVAL '8 days',
  '00000000-0000-0000-0000-000000000305'
), (
  -- A second WO that's still PO_pending — useful for demoing the Coupa wait.
  '00000000-0000-0000-0000-000000000501',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000400',
  '00000000-0000-0000-0000-000000000100',
  'WO-ACME-04-02', 'Acme Houston DC — install batch 2',
  'Second batch of 80 vehicles.',
  'Acme — Houston DC', '4500 Acme Way, Houston TX 77001',
  (CURRENT_DATE)::date, (CURRENT_DATE + INTERVAL '21 days')::date,
  0, 0, 0, 'po_pending',
  NOW() - INTERVAL '1 day',
  'PO-DRAFT-WO-ACME-04-02-XYZ', 'drafted',
  NOW() - INTERVAL '1 day', NULL,
  '00000000-0000-0000-0000-000000000305'
)
ON CONFLICT (tenant_id, code) DO NOTHING;

-- ─── Tasks for project 400 — 1 completed, 2 scheduled, 1 stale no-show ──────

INSERT INTO tasks (
  id, tenant_id, project_id, vehicle_id, work_order_id,
  type, status, device_type_code, device_serial,
  vendor_id, scheduled_date, completed_at, sequence_order
) VALUES
  -- completed install on vehicle 430
  ('00000000-0000-0000-0000-000000000460',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000400',
   '00000000-0000-0000-0000-000000000430',
   '00000000-0000-0000-0000-000000000500',
   'install', 'completed', 'GPS_TRACKER', 'SN-ACM-0001',
   '00000000-0000-0000-0000-000000000100',
   (CURRENT_DATE - INTERVAL '5 days')::date,
   NOW() - INTERVAL '5 days', 1),
  -- scheduled task on vehicle 431 — but in past, so SLA-at-risk picks it up
  ('00000000-0000-0000-0000-000000000461',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000400',
   '00000000-0000-0000-0000-000000000431',
   '00000000-0000-0000-0000-000000000500',
   'install', 'scheduled', 'DASHCAM', NULL,
   '00000000-0000-0000-0000-000000000100',
   (CURRENT_DATE - INTERVAL '2 days')::date,
   NULL, 1),
  -- assigned task awaiting schedule
  ('00000000-0000-0000-0000-000000000462',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000400',
   '00000000-0000-0000-0000-000000000432',
   '00000000-0000-0000-0000-000000000500',
   'install', 'assigned', 'GPS_TRACKER', NULL,
   '00000000-0000-0000-0000-000000000100',
   NULL, NULL, 1),
  -- the stale no-show task
  ('00000000-0000-0000-0000-000000000463',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000400',
   '00000000-0000-0000-0000-000000000432',
   '00000000-0000-0000-0000-000000000500',
   'install', 'no_show', 'DASHCAM', NULL,
   '00000000-0000-0000-0000-000000000100',
   (CURRENT_DATE - INTERVAL '3 days')::date,
   NULL, 2)
ON CONFLICT (id) DO NOTHING;

-- ─── No-show record (>24h old → escalation sweeper picks up) ─────────────────

INSERT INTO no_shows (
  id, tenant_id, task_id, project_id, vendor_id,
  reason, reason_details, cost_cents, currency,
  reported_by, reported_at
) VALUES (
  '00000000-0000-0000-0000-000000000470',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000463',
  '00000000-0000-0000-0000-000000000400',
  '00000000-0000-0000-0000-000000000100',
  'driver_unavailable',
  'Driver was on a long-haul delivery; vehicle not at site.',
  3500, 'USD',
  '00000000-0000-0000-0000-000000000303',
  NOW() - INTERVAL '36 hours'
) ON CONFLICT (id) DO NOTHING;

-- ─── Pre-seeded escalation (matches the no-show, raised to Sarah the IL) ─────

INSERT INTO escalations (
  id, tenant_id, project_id, work_order_id, task_id, no_show_id,
  reason_code, severity, summary, raised_to_user_id, status
) VALUES (
  '00000000-0000-0000-0000-000000000700',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000400',
  '00000000-0000-0000-0000-000000000500',
  '00000000-0000-0000-0000-000000000463',
  '00000000-0000-0000-0000-000000000470',
  'no_show_24h_unresolved', 'high',
  'No-show by FleetInstalls Pro on PROJ-ACME-2026-04 unresolved >24h: driver_unavailable.',
  '00000000-0000-0000-0000-000000000301',
  'open'
) ON CONFLICT (id) DO NOTHING;

-- ─── Scope amendment on project 400 (submitted, awaiting decision) ───────────

INSERT INTO scope_amendments (
  id, tenant_id, project_id, work_order_id, initiated_by,
  reason, delta_devices, delta_vehicles, delta_cost_cents,
  payload, status
) VALUES (
  '00000000-0000-0000-0000-000000000800',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000400',
  '00000000-0000-0000-0000-000000000500',
  '00000000-0000-0000-0000-000000000305',
  'Customer added 12 vehicles after WO was cut. Need additional GPS_TRACKERs.',
  12, 12, 90000,
  '{"device_type":"GPS_TRACKER","unit_cost_cents":7500}'::jsonb,
  'submitted'
) ON CONFLICT (id) DO NOTHING;

-- ─── Active permission grant: Alex grants Maya temp approve on project 401 ──

INSERT INTO permission_grants (
  id, tenant_id, grantee_user_id, granted_by,
  scope_type, scope_id, permission_keys, reason,
  status, granted_at, expires_at
) VALUES (
  '00000000-0000-0000-0000-000000000900',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000305',
  '00000000-0000-0000-0000-000000000302',
  'project', '00000000-0000-0000-0000-000000000401',
  ARRAY['approve_billing','change_project_status']::TEXT[],
  'OOO coverage for Sarah (back 2026-04-29). Approved by M. Singh on Slack #ops.',
  'active', NOW() - INTERVAL '1 hour',
  NOW() + INTERVAL '48 hours'
) ON CONFLICT (id) DO NOTHING;

-- ─── Billing summary in pushed_to_coupa state (so customer invoice shows) ────

INSERT INTO billing_summaries (
  id, tenant_id, project_id, vendor_id, status,
  install_count, uninstall_count, no_show_count,
  install_cost_cents, uninstall_cost_cents, no_show_cost_cents,
  total_amount_cents, currency, vendor_pricing_id,
  coupa_reference_id, coupa_invoice_number, coupa_po_number,
  coupa_invoice_status, coupa_payment_status,
  submitted_by, submitted_at, approved_by, approved_at,
  pushed_to_coupa_at
) VALUES (
  '00000000-0000-0000-0000-000000000600',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000400',
  '00000000-0000-0000-0000-000000000100',
  'pushed_to_coupa',
  1, 0, 1,
  7500, 0, 3500,
  11000, 'USD',
  '00000000-0000-0000-0000-000000000110',
  'COUPA-REQ-3041', 'INV-3041-001', 'PO-COUPA-3041',
  'approved', 'pending',
  '00000000-0000-0000-0000-000000000303', NOW() - INTERVAL '2 days',
  '00000000-0000-0000-0000-000000000305', NOW() - INTERVAL '1 day',
  NOW() - INTERVAL '12 hours'
) ON CONFLICT (vendor_id, project_id) DO NOTHING;

INSERT INTO billing_line_items (
  id, billing_summary_id, tenant_id, task_id,
  line_type, description, vehicle_vin, device_serial,
  device_type_code, unit_cost_cents, quantity, line_total_cents, currency
) VALUES
  ('00000000-0000-0000-0000-000000000610',
   '00000000-0000-0000-0000-000000000600',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000460',
   'install', 'GPS_TRACKER install on F-150 (TX-ACM-001)',
   '1FTFW1ET5DFC10312', 'SN-ACM-0001',
   'GPS_TRACKER', 7500, 1, 7500, 'USD'),
  ('00000000-0000-0000-0000-000000000611',
   '00000000-0000-0000-0000-000000000600',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000463',
   'no_show', 'DASHCAM no-show fee — TX-ACM-003',
   '1FTFW1ET5DFC10314', NULL,
   'DASHCAM', 3500, 1, 3500, 'USD')
ON CONFLICT (id) DO NOTHING;

-- ─── Documents + signature requests (no-show policy + SOW) ───────────────────

INSERT INTO documents (
  id, tenant_id, customer_id, project_id, kind, title, body_md,
  requires_signature, version, status, created_by
) VALUES
  ('00000000-0000-0000-0000-000000001000',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000200',
   NULL, 'no_show_policy',
   'Acme Logistics — Installation No-Show Policy',
   '## Acme No-Show Policy v1.0' || E'\n\n' ||
   'Vehicles must be at the agreed install location at the scheduled appointment.' || E'\n\n' ||
   'A no-show fee of **$35 per vehicle** is billable to Acme when:' || E'\n' ||
   '- The vehicle is not present at the appointment, **and**' || E'\n' ||
   '- The technician documented arrival per the standard procedure.' || E'\n\n' ||
   'By signing, Acme acknowledges this policy applies to all V1 ProInstall projects.',
   true, 1, 'active',
   '00000000-0000-0000-0000-000000000302'),
  ('00000000-0000-0000-0000-000000001001',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000400', 'sow',
   'SOW — PROJ-ACME-2026-04',
   '## Statement of Work' || E'\n\n' ||
   'Project: PROJ-ACME-2026-04 (Acme Logistics — Q2 ProInstall)' || E'\n\n' ||
   '**Scope:** GPS_TRACKER and DASHCAM installation on 240 vehicles ' ||
   'across 3 Acme sites (Houston, Phoenix, Nashville).' || E'\n\n' ||
   'Refer to attached PDF for full terms.',
   false, 1, 'active',
   '00000000-0000-0000-0000-000000000305')
ON CONFLICT (id) DO NOTHING;

-- Pending signature for Sam Chen on the no-show policy (action item)
INSERT INTO document_signatures (
  id, tenant_id, document_id, signer_user_id,
  signer_name, signer_email, signer_title, status
) VALUES (
  '00000000-0000-0000-0000-000000001010',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000001000',
  '00000000-0000-0000-0000-000000000304',
  'Sam Chen', 'sam.chen@acmelogistics.dev',
  'Director of Fleet Ops', 'pending'
) ON CONFLICT (id) DO NOTHING;

-- ─── Service requests from Sam (one open, one in_progress + a reply) ─────────

INSERT INTO service_requests (
  id, tenant_id, customer_id, project_id, raised_by, assigned_to,
  kind, priority, status, subject, body
) VALUES
  ('00000000-0000-0000-0000-000000001100',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000200',
   '00000000-0000-0000-0000-000000000400',
   '00000000-0000-0000-0000-000000000304',
   '00000000-0000-0000-0000-000000000305',
   'support', 'high', 'open',
   'Vehicle TX-ACM-002 device offline since install',
   'The dashcam on TX-ACM-002 has not reported in since the install on Tuesday. Driver says it has no power LED.'),
  ('00000000-0000-0000-0000-000000001101',
   '00000000-0000-0000-0000-000000000001',
   '00000000-0000-0000-0000-000000000200',
   NULL,
   '00000000-0000-0000-0000-000000000304',
   '00000000-0000-0000-0000-000000000305',
   'change_request', 'normal', 'in_progress',
   'Add 12 more vehicles to PROJ-ACME-2026-04',
   'We acquired 12 additional Ford F-150s — need to add to the current install batch.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO service_request_messages (
  id, tenant_id, service_request_id, author_id, author_type, body
) VALUES (
  '00000000-0000-0000-0000-000000001110',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000001101',
  '00000000-0000-0000-0000-000000000305',
  'internal',
  'Acknowledged — opening a scope amendment now. Will follow up with revised PO.'
) ON CONFLICT (id) DO NOTHING;

-- ─── Fleet sync log: sample fleet vehicles for Acme to link in the UI ────────

INSERT INTO fleet_sync_log (
  id, tenant_id, customer_id, direction, operation, payload, status
) VALUES (
  '00000000-0000-0000-0000-000000001200',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000200',
  'inbound', 'fleet_pull',
  jsonb_build_object('vehicles', jsonb_build_array(
    jsonb_build_object('vin','1FTFW1ET5DFC20001','make','Ford','model','F-150','year',2023,
                       'license_plate','TX-ACM-101','location_name','Acme — Houston DC',
                       'fleet_external_id','FA-77001'),
    jsonb_build_object('vin','1FTFW1ET5DFC20002','make','Ford','model','F-150','year',2023,
                       'license_plate','TX-ACM-102','location_name','Acme — Houston DC',
                       'fleet_external_id','FA-77002'),
    jsonb_build_object('vin','1FTFW1ET5DFC20003','make','Ford','model','Transit','year',2023,
                       'license_plate','TX-ACM-103','location_name','Acme — Houston DC',
                       'fleet_external_id','FA-77003')
  )),
  'success'
) ON CONFLICT (id) DO NOTHING;

-- ─── In-app notifications (one per user, demoing the bell) ───────────────────

INSERT INTO notifications (
  id, tenant_id, channel, recipient_user, subject, body,
  template_key, related_entity_type, related_entity_id, status, sent_at
) VALUES
  -- Sarah (IL) — escalation alert
  ('00000000-0000-0000-0000-000000001300',
   '00000000-0000-0000-0000-000000000001', 'in_app',
   '00000000-0000-0000-0000-000000000301',
   'Escalation: no-show >24h on PROJ-ACME-2026-04',
   'FleetInstalls Pro reported no-show 36h ago. Resolve or dismiss in /dashboard/escalations.',
   'escalation.no_show_24h_unresolved',
   'escalation', '00000000-0000-0000-0000-000000000700', 'sent',
   NOW() - INTERVAL '12 hours'),
  -- Maya (PM) — assignment + scope amendment
  ('00000000-0000-0000-0000-000000001301',
   '00000000-0000-0000-0000-000000000001', 'in_app',
   '00000000-0000-0000-0000-000000000305',
   'You were assigned to PROJ-ACME-2026-04',
   'Sarah assigned you as project owner. Kickoff was 14 days ago.',
   'project.assignee.assigned',
   'project', '00000000-0000-0000-0000-000000000400', 'sent',
   NOW() - INTERVAL '14 days'),
  ('00000000-0000-0000-0000-000000001302',
   '00000000-0000-0000-0000-000000000001', 'in_app',
   '00000000-0000-0000-0000-000000000305',
   'Temporary access granted on PROJ-ACME-2026-05',
   'Alex granted you temp approve_billing + change_project_status until tomorrow.',
   'permission.grant.created',
   'permission_grant', '00000000-0000-0000-0000-000000000900', 'sent',
   NOW() - INTERVAL '1 hour'),
  -- Jordan (vendor) — new WO assigned
  ('00000000-0000-0000-0000-000000001303',
   '00000000-0000-0000-0000-000000000001', 'in_app',
   '00000000-0000-0000-0000-000000000303',
   'New Work Order assigned: WO-ACME-04-02',
   'You''ve been assigned "Acme Houston DC — install batch 2". PO is being drafted in Coupa.',
   'work_order.assigned',
   'work_order', '00000000-0000-0000-0000-000000000501', 'sent',
   NOW() - INTERVAL '1 day'),
  -- Sam (customer) — signature required
  ('00000000-0000-0000-0000-000000001304',
   '00000000-0000-0000-0000-000000000001', 'in_app',
   '00000000-0000-0000-0000-000000000304',
   'Action required: sign "Acme Logistics — Installation No-Show Policy"',
   'A new document is awaiting your signature in /portal/documents.',
   'document.no_show_policy.signature_required',
   'document', '00000000-0000-0000-0000-000000001000', 'sent',
   NOW() - INTERVAL '6 hours')
ON CONFLICT (id) DO NOTHING;

-- ─── Optional: pre-seeded events_outbox row so /events drainPending has work ─

INSERT INTO events_outbox (
  id, tenant_id, event_type, aggregate_type, aggregate_id, payload, produced_by
) VALUES (
  '00000000-0000-0000-0000-000000001400',
  '00000000-0000-0000-0000-000000000001',
  'aim.project.on_hold.v1', 'project',
  '00000000-0000-0000-0000-000000000401',
  jsonb_build_object('from','active','to','on_hold',
                     'reason','Acme dock area not ready'),
  '00000000-0000-0000-0000-000000000301'
) ON CONFLICT (id) DO NOTHING;
