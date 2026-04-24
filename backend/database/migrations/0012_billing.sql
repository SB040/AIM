-- =============================================================================
-- 0012: Billing Summaries, Line Items, and Coupa Sync
-- Billing is calculated by the system; pushed to Coupa for invoice/PO processing.
-- =============================================================================

CREATE TABLE billing_summaries (
  id                 UUID           PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id          UUID           NOT NULL REFERENCES tenants(id),
  project_id         UUID           NOT NULL REFERENCES projects(id),
  vendor_id          UUID           NOT NULL REFERENCES vendors(id),

  status             billing_status NOT NULL DEFAULT 'draft',

  -- Calculated counts (snapshot at generation time — immutable once submitted)
  install_count      INTEGER        NOT NULL DEFAULT 0 CHECK (install_count >= 0),
  uninstall_count    INTEGER        NOT NULL DEFAULT 0 CHECK (uninstall_count >= 0),
  no_show_count      INTEGER        NOT NULL DEFAULT 0 CHECK (no_show_count >= 0),

  -- Cost snapshots (in cents — from vendor_pricing at generation time)
  install_cost_cents    BIGINT      NOT NULL DEFAULT 0 CHECK (install_cost_cents >= 0),
  uninstall_cost_cents  BIGINT      NOT NULL DEFAULT 0 CHECK (uninstall_cost_cents >= 0),
  no_show_cost_cents    BIGINT      NOT NULL DEFAULT 0 CHECK (no_show_cost_cents >= 0),

  -- Computed total (deterministic: sum of line items)
  total_amount_cents    BIGINT      NOT NULL DEFAULT 0 CHECK (total_amount_cents >= 0),
  currency              VARCHAR(3)  NOT NULL DEFAULT 'USD',

  -- Pricing snapshot reference
  vendor_pricing_id     UUID        REFERENCES vendor_pricing(id),

  -- Coupa
  coupa_reference_id    VARCHAR(255),
  coupa_invoice_number  VARCHAR(255),
  coupa_po_number       VARCHAR(255),
  coupa_invoice_status  VARCHAR(100),
  coupa_payment_status  VARCHAR(100),
  coupa_paid_at         TIMESTAMPTZ,

  -- Lifecycle
  submitted_by    UUID        REFERENCES users(id),
  submitted_at    TIMESTAMPTZ,
  approved_by     UUID        REFERENCES users(id),
  approved_at     TIMESTAMPTZ,
  pushed_to_coupa_at TIMESTAMPTZ,
  last_synced_at  TIMESTAMPTZ,

  notes           TEXT,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- One billing summary per vendor per project (can be regenerated until submitted)
  CONSTRAINT uq_billing_vendor_project UNIQUE (vendor_id, project_id)
);

CREATE TRIGGER trg_billing_summaries_updated_at
  BEFORE UPDATE ON billing_summaries
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_billing_tenant_id    ON billing_summaries(tenant_id);
CREATE INDEX idx_billing_project_id   ON billing_summaries(project_id);
CREATE INDEX idx_billing_vendor_id    ON billing_summaries(vendor_id);
CREATE INDEX idx_billing_status       ON billing_summaries(status);

-- =============================================================================
-- Billing line items (detail behind the summary)
-- =============================================================================

CREATE TABLE billing_line_items (
  id                 UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  billing_summary_id UUID        NOT NULL REFERENCES billing_summaries(id) ON DELETE CASCADE,
  tenant_id          UUID        NOT NULL REFERENCES tenants(id),
  task_id            UUID        REFERENCES tasks(id),

  line_type          VARCHAR(50) NOT NULL,  -- 'install' | 'uninstall' | 'no_show'
  description        TEXT        NOT NULL,
  vehicle_vin        VARCHAR(17),
  device_serial      VARCHAR(100),
  device_type_code   VARCHAR(100),
  unit_cost_cents    BIGINT      NOT NULL CHECK (unit_cost_cents >= 0),
  quantity           SMALLINT    NOT NULL DEFAULT 1 CHECK (quantity > 0),
  line_total_cents   BIGINT      NOT NULL CHECK (line_total_cents >= 0),
  currency           VARCHAR(3)  NOT NULL DEFAULT 'USD',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_billing_items_summary_id ON billing_line_items(billing_summary_id);
CREATE INDEX idx_billing_items_tenant_id  ON billing_line_items(tenant_id);

-- =============================================================================
-- Coupa sync log (audit trail of all Coupa API calls)
-- =============================================================================

CREATE TABLE coupa_sync_logs (
  id                 UUID              PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id          UUID              NOT NULL REFERENCES tenants(id),
  billing_summary_id UUID              NOT NULL REFERENCES billing_summaries(id),
  direction          VARCHAR(20)       NOT NULL,   -- 'outbound' | 'inbound'
  status             coupa_sync_status NOT NULL DEFAULT 'pending',
  request_payload    JSONB,
  response_payload   JSONB,
  http_status_code   SMALLINT,
  error_message      TEXT,
  retry_count        SMALLINT          NOT NULL DEFAULT 0,
  synced_at          TIMESTAMPTZ       NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_coupa_sync_tenant_id          ON coupa_sync_logs(tenant_id);
CREATE INDEX idx_coupa_sync_billing_summary_id ON coupa_sync_logs(billing_summary_id);
CREATE INDEX idx_coupa_sync_status             ON coupa_sync_logs(status);

COMMENT ON TABLE billing_summaries IS 'Calculated billing per vendor per project. Pushed to Coupa. Immutable once submitted.';
COMMENT ON TABLE billing_line_items IS 'Detail lines behind billing summary. One row per task.';
COMMENT ON TABLE coupa_sync_logs    IS 'Immutable log of all Coupa API interactions.';
