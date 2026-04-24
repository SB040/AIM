-- =============================================================================
-- 0007: Projects and Salesforce sync
-- One project per Salesforce Opportunity.
-- =============================================================================

CREATE TABLE projects (
  id                  UUID           PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id           UUID           NOT NULL REFERENCES tenants(id),
  customer_id         UUID           NOT NULL REFERENCES customers(id),

  -- Salesforce linkage (immutable once set)
  sf_opportunity_id   VARCHAR(255)   UNIQUE,
  sf_opportunity_name VARCHAR(500),

  name                VARCHAR(500)   NOT NULL,
  description         TEXT,
  status              project_status NOT NULL DEFAULT 'draft',
  priority            VARCHAR(50)    NOT NULL DEFAULT 'normal', -- low | normal | high | critical
  sla_date            DATE,                                     -- target completion date
  site_name           VARCHAR(255),
  site_address        TEXT,

  -- Computed / denormalized (updated by triggers/events)
  total_vehicles      INTEGER        NOT NULL DEFAULT 0,
  total_tasks         INTEGER        NOT NULL DEFAULT 0,
  completed_tasks     INTEGER        NOT NULL DEFAULT 0,
  completion_pct      NUMERIC(5,2)   NOT NULL DEFAULT 0.00,

  -- Lifecycle timestamps
  activated_at        TIMESTAMPTZ,
  completed_at        TIMESTAMPTZ,
  closed_at           TIMESTAMPTZ,

  -- Audit
  created_by          UUID           REFERENCES users(id),
  updated_by          UUID           REFERENCES users(id),
  created_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  deleted_at          TIMESTAMPTZ
);

CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_projects_tenant_id       ON projects(tenant_id);
CREATE INDEX idx_projects_customer_id     ON projects(customer_id);
CREATE INDEX idx_projects_status          ON projects(status);
CREATE INDEX idx_projects_sf_opp_id       ON projects(sf_opportunity_id) WHERE sf_opportunity_id IS NOT NULL;
CREATE INDEX idx_projects_sla_date        ON projects(sla_date) WHERE sla_date IS NOT NULL;
CREATE INDEX idx_projects_created_at      ON projects(created_at DESC);

-- =============================================================================
-- Salesforce opportunity sync records
-- Stores raw SF payload and sync history.
-- =============================================================================

CREATE TABLE salesforce_sync_records (
  id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID        NOT NULL REFERENCES tenants(id),
  project_id      UUID        REFERENCES projects(id),
  sf_opportunity_id VARCHAR(255) NOT NULL,
  direction       VARCHAR(20) NOT NULL,   -- 'inbound' | 'outbound'
  event_type      VARCHAR(100) NOT NULL,  -- 'opportunity_won' | 'status_update' | etc.
  payload         JSONB       NOT NULL,   -- raw SF payload
  status          VARCHAR(50) NOT NULL DEFAULT 'success', -- 'success' | 'failed' | 'pending'
  error_message   TEXT,
  processed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sf_sync_tenant_id       ON salesforce_sync_records(tenant_id);
CREATE INDEX idx_sf_sync_project_id      ON salesforce_sync_records(project_id);
CREATE INDEX idx_sf_sync_sf_opp_id       ON salesforce_sync_records(sf_opportunity_id);
CREATE INDEX idx_sf_sync_processed_at    ON salesforce_sync_records(processed_at DESC);

COMMENT ON TABLE projects               IS 'Core entity. One per Salesforce Opportunity. State machine enforced at app layer.';
COMMENT ON TABLE salesforce_sync_records IS 'Immutable log of all SF inbound/outbound events.';
