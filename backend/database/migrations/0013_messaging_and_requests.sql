-- =============================================================================
-- 0013: Messaging and Location Change Requests
-- =============================================================================

-- Project-scoped messaging between Ops team and Customer
CREATE TABLE messages (
  id           UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id    UUID                NOT NULL REFERENCES tenants(id),
  project_id   UUID                NOT NULL REFERENCES projects(id),
  thread_id    UUID                NOT NULL DEFAULT uuid_generate_v4(),
  sender_id    UUID                NOT NULL REFERENCES users(id),
  sender_type  message_sender_type NOT NULL,
  body         TEXT                NOT NULL,
  is_read      BOOLEAN             NOT NULL DEFAULT false,
  read_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ         NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_tenant_id  ON messages(tenant_id);
CREATE INDEX idx_messages_project_id ON messages(project_id);
CREATE INDEX idx_messages_thread_id  ON messages(thread_id);
CREATE INDEX idx_messages_sender_id  ON messages(sender_id);
CREATE INDEX idx_messages_created_at ON messages(created_at DESC);

-- =============================================================================
-- Location change requests (customer-initiated)
-- =============================================================================

CREATE TABLE location_change_requests (
  id               UUID                    PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id        UUID                    NOT NULL REFERENCES tenants(id),
  vehicle_id       UUID                    NOT NULL REFERENCES vehicles(id),
  project_id       UUID                    NOT NULL REFERENCES projects(id),
  requested_by     UUID                    NOT NULL REFERENCES users(id),

  current_location_name    VARCHAR(255),
  current_location_address TEXT,
  new_location_name        VARCHAR(255)    NOT NULL,
  new_location_address     TEXT            NOT NULL,
  new_location_lat         NUMERIC(10,7),
  new_location_lng         NUMERIC(10,7),
  reason                   TEXT,

  status           location_change_status  NOT NULL DEFAULT 'pending',
  reviewed_by      UUID                    REFERENCES users(id),
  reviewed_at      TIMESTAMPTZ,
  review_notes     TEXT,

  created_at       TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ             NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_location_change_updated_at
  BEFORE UPDATE ON location_change_requests
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_lcr_tenant_id   ON location_change_requests(tenant_id);
CREATE INDEX idx_lcr_vehicle_id  ON location_change_requests(vehicle_id);
CREATE INDEX idx_lcr_project_id  ON location_change_requests(project_id);
CREATE INDEX idx_lcr_status      ON location_change_requests(status);

COMMENT ON TABLE messages                IS 'Project-scoped bidirectional messaging between ops and customers.';
COMMENT ON TABLE location_change_requests IS 'Customer-initiated vehicle location change requests. Reviewed by ops.';
