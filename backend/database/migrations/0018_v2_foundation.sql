-- =============================================================================
-- 0018: V2 Foundation — schema for the 14-feature build-out
--
-- Adds:
--   * project status: 'on_hold', 'scheduled', 'opp_closed_lost'
--   * project lifecycle metadata (status_reason, kickoff/forecasted dates)
--   * users.is_team_lead + users.manager_id (IL specialisation)
--   * events_outbox / notifications_outbox / fleet_sync_log
--   * permission_grants (OOO temporary access)
--   * impersonation_sessions (View As)
-- All other feature tables live in 0019..0022.
-- =============================================================================

-- ─── Extend project_status enum ───────────────────────────────────────────────
ALTER TYPE project_status ADD VALUE IF NOT EXISTS 'scheduled'        BEFORE 'active';
ALTER TYPE project_status ADD VALUE IF NOT EXISTS 'on_hold'          AFTER 'in_progress';
ALTER TYPE project_status ADD VALUE IF NOT EXISTS 'opp_closed_lost'  AFTER 'cancelled';

-- ─── Project lifecycle metadata ───────────────────────────────────────────────
ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS status_reason       TEXT,
  ADD COLUMN IF NOT EXISTS status_changed_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS status_changed_by   UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS kickoff_date        DATE,
  ADD COLUMN IF NOT EXISTS forecasted_end_date DATE,
  ADD COLUMN IF NOT EXISTS sla_at_risk         BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sla_at_risk_reason  TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_at        TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_projects_sla_at_risk ON projects(sla_at_risk) WHERE sla_at_risk = true;

-- ─── IL / team-lead support on users ──────────────────────────────────────────
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_team_lead BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS manager_id   UUID REFERENCES users(id);

CREATE INDEX IF NOT EXISTS idx_users_manager_id ON users(manager_id) WHERE manager_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_team_lead  ON users(tenant_id) WHERE is_team_lead = true;

-- Optional project assignee (the PM who owns the project)
ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS assignee_id UUID REFERENCES users(id);

CREATE INDEX IF NOT EXISTS idx_projects_assignee_id ON projects(assignee_id) WHERE assignee_id IS NOT NULL;

-- ─── Event outbox (canonical event sink, drained by EventBus) ─────────────────
CREATE TABLE IF NOT EXISTS events_outbox (
  id              UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  event_type      VARCHAR(120) NOT NULL,
  aggregate_type  VARCHAR(80)  NOT NULL,
  aggregate_id    UUID,
  payload         JSONB        NOT NULL,
  correlation_id  VARCHAR(36),
  produced_by     UUID         REFERENCES users(id),
  produced_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  delivered_at    TIMESTAMPTZ,
  delivery_attempts INTEGER    NOT NULL DEFAULT 0,
  last_error      TEXT
);

CREATE INDEX IF NOT EXISTS idx_events_outbox_tenant   ON events_outbox(tenant_id);
CREATE INDEX IF NOT EXISTS idx_events_outbox_pending  ON events_outbox(produced_at) WHERE delivered_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_outbox_type     ON events_outbox(event_type);

-- ─── Notifications outbox (pluggable: console / db / sendgrid) ────────────────
CREATE TYPE notification_channel AS ENUM ('email','in_app','slack','webhook');
CREATE TYPE notification_status  AS ENUM ('pending','sent','failed','suppressed');

CREATE TABLE IF NOT EXISTS notifications (
  id              UUID                 PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID                 NOT NULL REFERENCES tenants(id),
  channel         notification_channel NOT NULL,
  recipient_user  UUID                 REFERENCES users(id),
  recipient_email VARCHAR(255),
  subject         VARCHAR(500)         NOT NULL,
  body            TEXT                 NOT NULL,
  template_key    VARCHAR(120),
  related_entity_type VARCHAR(100),
  related_entity_id   UUID,
  status          notification_status  NOT NULL DEFAULT 'pending',
  error_message   TEXT,
  metadata        JSONB                NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ          NOT NULL DEFAULT NOW(),
  sent_at         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_notifications_tenant ON notifications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user   ON notifications(recipient_user) WHERE recipient_user IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(recipient_user, created_at DESC)
  WHERE status = 'sent' AND channel = 'in_app';

-- ─── Fleet App sync log (stubbed integration) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS fleet_sync_log (
  id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID        NOT NULL REFERENCES tenants(id),
  customer_id     UUID        NOT NULL REFERENCES customers(id),
  direction       VARCHAR(20) NOT NULL,
  operation       VARCHAR(60) NOT NULL,
  payload         JSONB       NOT NULL,
  status          VARCHAR(30) NOT NULL DEFAULT 'success',
  error_message   TEXT,
  synced_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fleet_sync_tenant   ON fleet_sync_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fleet_sync_customer ON fleet_sync_log(customer_id);

-- ─── Permission grants (OOO / temporary access) ───────────────────────────────
CREATE TYPE permission_grant_status AS ENUM ('active','revoked','expired');

CREATE TABLE IF NOT EXISTS permission_grants (
  id                UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id),
  grantee_user_id   UUID         NOT NULL REFERENCES users(id),
  granted_by        UUID         NOT NULL REFERENCES users(id),
  scope_type        VARCHAR(60)  NOT NULL,
  scope_id          UUID,
  permission_keys   TEXT[]       NOT NULL,
  reason            TEXT         NOT NULL,
  status            permission_grant_status NOT NULL DEFAULT 'active',
  granted_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  expires_at        TIMESTAMPTZ  NOT NULL,
  revoked_at        TIMESTAMPTZ,
  revoked_by        UUID         REFERENCES users(id),
  revocation_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_grants_grantee  ON permission_grants(grantee_user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_grants_expiring ON permission_grants(expires_at)      WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_grants_scope    ON permission_grants(scope_type, scope_id);

-- ─── Impersonation sessions (View As) ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS impersonation_sessions (
  id                  UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id           UUID        NOT NULL REFERENCES tenants(id),
  admin_user_id       UUID        NOT NULL REFERENCES users(id),
  impersonated_user_id UUID       NOT NULL REFERENCES users(id),
  reason              TEXT        NOT NULL,
  started_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at          TIMESTAMPTZ NOT NULL,
  ended_at            TIMESTAMPTZ,
  end_reason          VARCHAR(60),
  ip_address          INET,
  user_agent          TEXT
);

CREATE INDEX IF NOT EXISTS idx_impersonation_admin    ON impersonation_sessions(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_target   ON impersonation_sessions(impersonated_user_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_active   ON impersonation_sessions(expires_at) WHERE ended_at IS NULL;

COMMENT ON TABLE events_outbox          IS 'Canonical event sink. EventBus drains pending rows; survives restart.';
COMMENT ON TABLE notifications          IS 'Per-recipient notification queue. Channels: email, in_app, slack, webhook.';
COMMENT ON TABLE permission_grants      IS 'Temporary permission grants (OOO coverage). Scheduler auto-revokes at expires_at.';
COMMENT ON TABLE impersonation_sessions IS 'Admin View As sessions. Audit trail uses admin_user_id as actor with impersonated_user_id metadata.';
COMMENT ON TABLE fleet_sync_log         IS 'Inbound/outbound sync log to the Motive Fleet App.';
