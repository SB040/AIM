-- =============================================================================
-- 0008: Vehicles and Device Requirements
-- Vehicles uploaded by customer (CSV). One vehicle can need multiple devices.
-- =============================================================================

CREATE TABLE vehicles (
  id              UUID           PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID           NOT NULL REFERENCES tenants(id),
  project_id      UUID           NOT NULL REFERENCES projects(id),
  customer_id     UUID           NOT NULL REFERENCES customers(id),

  -- Vehicle identity
  vin             VARCHAR(17)    NOT NULL,
  make            VARCHAR(100),
  model           VARCHAR(100),
  year            SMALLINT,
  license_plate   VARCHAR(50),
  color           VARCHAR(50),

  -- Location
  location_name   VARCHAR(255),
  location_address TEXT,
  location_lat    NUMERIC(10,7),
  location_lng    NUMERIC(10,7),

  status          vehicle_status NOT NULL DEFAULT 'pending',
  notes           TEXT,

  -- Upload tracking
  upload_batch_id UUID,                               -- groups vehicles from same CSV upload
  original_row    JSONB,                              -- raw CSV row for audit trail

  created_by      UUID           REFERENCES users(id),
  created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ,

  -- VIN must be unique across the entire system (not just per project)
  CONSTRAINT uq_vehicles_vin UNIQUE (vin),

  CONSTRAINT chk_vehicles_vin_length
    CHECK (char_length(vin) = 17),

  CONSTRAINT chk_vehicles_vin_chars
    CHECK (vin ~ '^[A-HJ-NPR-Z0-9]{17}$')  -- No I, O, Q per ISO 3779
);

CREATE TRIGGER trg_vehicles_updated_at
  BEFORE UPDATE ON vehicles
  FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

CREATE INDEX idx_vehicles_tenant_id   ON vehicles(tenant_id);
CREATE INDEX idx_vehicles_project_id  ON vehicles(project_id);
CREATE INDEX idx_vehicles_customer_id ON vehicles(customer_id);
CREATE INDEX idx_vehicles_vin         ON vehicles(vin);
CREATE INDEX idx_vehicles_status      ON vehicles(status);

-- =============================================================================
-- Vehicle device requirements
-- What devices each vehicle needs installed (from customer CSV upload).
-- device_type_code is known upfront; serial assigned at completion.
-- =============================================================================

CREATE TABLE vehicle_device_requirements (
  id                UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id        UUID         NOT NULL REFERENCES vehicles(id),
  project_id        UUID         NOT NULL REFERENCES projects(id),
  tenant_id         UUID         NOT NULL REFERENCES tenants(id),
  device_type_code  VARCHAR(100) NOT NULL,          -- e.g. 'GPS_TRACKER', 'DASHCAM'
  quantity          SMALLINT     NOT NULL DEFAULT 1 CHECK (quantity > 0),
  is_replacement    BOOLEAN      NOT NULL DEFAULT false,
  existing_serial   VARCHAR(100),                   -- serial of device being replaced (if known)
  notes             TEXT,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vdr_vehicle_id   ON vehicle_device_requirements(vehicle_id);
CREATE INDEX idx_vdr_project_id   ON vehicle_device_requirements(project_id);
CREATE INDEX idx_vdr_device_type  ON vehicle_device_requirements(device_type_code);

COMMENT ON TABLE vehicles                   IS 'Fleet vehicles. VIN globally unique. Status driven by task state.';
COMMENT ON TABLE vehicle_device_requirements IS 'What each vehicle needs. Device type known upfront; serial assigned at completion.';
