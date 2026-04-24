-- =============================================================================
-- 0021: Documents + Service Requests + Customer Invoice View
-- =============================================================================

-- ─── Documents (no-show policy, BAA, SOW, amendments) + signatures ────────────
CREATE TYPE document_kind AS ENUM (
  'no_show_policy','baa','sow','sow_amendment','msa','custom'
);
CREATE TYPE document_status AS ENUM ('draft','active','superseded','archived');
CREATE TYPE signature_status AS ENUM ('pending','signed','declined','expired');

CREATE TABLE IF NOT EXISTS documents (
  id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID            NOT NULL REFERENCES tenants(id),
  customer_id     UUID            REFERENCES customers(id),
  project_id      UUID            REFERENCES projects(id),
  kind            document_kind   NOT NULL,
  title           VARCHAR(500)    NOT NULL,
  body_md         TEXT,
  storage_url     TEXT,
  version         INTEGER         NOT NULL DEFAULT 1,
  status          document_status NOT NULL DEFAULT 'active',
  requires_signature BOOLEAN      NOT NULL DEFAULT true,
  created_by      UUID            REFERENCES users(id),
  created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX IF NOT EXISTS idx_documents_tenant   ON documents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_documents_customer ON documents(customer_id) WHERE customer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_documents_project  ON documents(project_id) WHERE project_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_documents_kind     ON documents(kind);

CREATE TABLE IF NOT EXISTS document_signatures (
  id              UUID             PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID             NOT NULL REFERENCES tenants(id),
  document_id     UUID             NOT NULL REFERENCES documents(id),
  signer_user_id  UUID             NOT NULL REFERENCES users(id),
  signer_name     VARCHAR(255)     NOT NULL,
  signer_email    VARCHAR(255)     NOT NULL,
  signer_title    VARCHAR(255),
  status          signature_status NOT NULL DEFAULT 'pending',
  signature_text  VARCHAR(500),
  ip_address      INET,
  user_agent      TEXT,
  created_at      TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  signed_at       TIMESTAMPTZ,
  declined_at     TIMESTAMPTZ,
  decline_reason  TEXT
);

CREATE INDEX IF NOT EXISTS idx_doc_sig_tenant   ON document_signatures(tenant_id);
CREATE INDEX IF NOT EXISTS idx_doc_sig_document ON document_signatures(document_id);
CREATE INDEX IF NOT EXISTS idx_doc_sig_signer   ON document_signatures(signer_user_id);

CREATE OR REPLACE RULE document_signatures_no_modify_signed AS
  ON UPDATE TO document_signatures
  WHERE OLD.status = 'signed'
  DO INSTEAD NOTHING;

-- ─── Service Requests (customer support tickets) ──────────────────────────────
CREATE TYPE service_request_kind AS ENUM (
  'support','question','complaint','change_request','other'
);
CREATE TYPE service_request_status AS ENUM (
  'open','in_progress','waiting_customer','resolved','closed','cancelled'
);
CREATE TYPE service_request_priority AS ENUM ('low','normal','high','urgent');

CREATE TABLE IF NOT EXISTS service_requests (
  id              UUID                      PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID                      NOT NULL REFERENCES tenants(id),
  customer_id     UUID                      NOT NULL REFERENCES customers(id),
  project_id      UUID                      REFERENCES projects(id),
  raised_by       UUID                      NOT NULL REFERENCES users(id),
  assigned_to     UUID                      REFERENCES users(id),
  kind            service_request_kind      NOT NULL DEFAULT 'support',
  priority        service_request_priority  NOT NULL DEFAULT 'normal',
  status          service_request_status    NOT NULL DEFAULT 'open',
  subject         VARCHAR(500)              NOT NULL,
  body            TEXT                      NOT NULL,
  resolution_notes TEXT,
  resolved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ               NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ               NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_service_requests_updated_at
  BEFORE UPDATE ON service_requests
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX IF NOT EXISTS idx_sr_tenant   ON service_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sr_customer ON service_requests(customer_id);
CREATE INDEX IF NOT EXISTS idx_sr_project  ON service_requests(project_id) WHERE project_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sr_open     ON service_requests(status) WHERE status IN ('open','in_progress','waiting_customer');

CREATE TABLE IF NOT EXISTS service_request_messages (
  id              UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID         NOT NULL REFERENCES tenants(id),
  service_request_id UUID      NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  author_id       UUID         NOT NULL REFERENCES users(id),
  author_type     VARCHAR(30)  NOT NULL,
  body            TEXT         NOT NULL,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sr_msg_request ON service_request_messages(service_request_id);

-- ─── Customer-facing invoice view (read-only projection of billing) ───────────
-- We don't store separate invoices; this is a view over the existing
-- billing_summaries table for customer-portal consumption.
CREATE OR REPLACE VIEW customer_invoice_view AS
SELECT
  bs.id                       AS billing_summary_id,
  bs.tenant_id,
  p.customer_id,
  bs.project_id,
  p.name                      AS project_name,
  v.name                      AS vendor_name,
  bs.status,
  bs.total_amount_cents,
  bs.currency,
  bs.coupa_invoice_number,
  bs.coupa_po_number,
  bs.coupa_invoice_status   AS coupa_status,
  bs.coupa_payment_status,
  bs.coupa_paid_at,
  bs.submitted_at,
  bs.approved_at,
  bs.created_at
FROM billing_summaries bs
JOIN projects p  ON p.id = bs.project_id
JOIN vendors  v  ON v.id = bs.vendor_id
WHERE bs.status IN ('approved','pushed_to_coupa','coupa_synced','paid');

COMMENT ON TABLE documents               IS 'Customer-visible documents (policies, BAAs, SOWs).';
COMMENT ON TABLE document_signatures     IS 'E-signature records. Signed rows are immutable via DB rule.';
COMMENT ON TABLE service_requests        IS 'Customer support tickets. Routed to PM/Admin.';
COMMENT ON VIEW  customer_invoice_view   IS 'Customer-facing projection of approved+ billing summaries.';
