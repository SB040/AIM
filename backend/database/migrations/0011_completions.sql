-- =============================================================================
-- 0011: Installation Completions and Vehicle Installed Devices
-- Completion record created when technician submits POST /tasks/:id/complete.
-- Vehicle↔serial relationship created here for the first time.
-- =============================================================================

CREATE TABLE installation_completions (
  id                   UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id            UUID        NOT NULL REFERENCES tenants(id),
  task_id              UUID        NOT NULL REFERENCES tasks(id) UNIQUE,
  project_id           UUID        NOT NULL REFERENCES projects(id),
  vehicle_id           UUID        NOT NULL REFERENCES vehicles(id),

  -- Validated at completion time
  vin_confirmed        VARCHAR(17) NOT NULL,
  device_serial        VARCHAR(100) NOT NULL,
  device_type_code     VARCHAR(100) NOT NULL,

  -- Health check
  health_check_passed  BOOLEAN     NOT NULL,
  health_check_data    JSONB       NOT NULL DEFAULT '{}',  -- signal strength, GPS lock, etc.

  -- Field evidence
  photo_urls           TEXT[]      NOT NULL DEFAULT '{}',
  gps_lat              NUMERIC(10,7),
  gps_lng              NUMERIC(10,7),
  completion_notes     TEXT,

  -- Who did it
  technician_id        UUID        REFERENCES technicians(id),
  submitted_by_user_id UUID        REFERENCES users(id),

  -- Outcome
  outcome              VARCHAR(20) NOT NULL,               -- 'pass' | 'fail'
  failure_reason       TEXT,

  completed_at         TIMESTAMPTZ NOT NULL,               -- time of physical installation
  submitted_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(), -- time of API submission
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_completions_tenant_id   ON installation_completions(tenant_id);
CREATE INDEX idx_completions_project_id  ON installation_completions(project_id);
CREATE INDEX idx_completions_vehicle_id  ON installation_completions(vehicle_id);
CREATE INDEX idx_completions_device_serial ON installation_completions(device_serial);

-- =============================================================================
-- Vehicle installed devices
-- The authoritative record of what device is currently on what vehicle.
-- Created on successful completion; uninstalled_at set on uninstall completion.
-- =============================================================================

CREATE TABLE vehicle_installed_devices (
  id               UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id        UUID         NOT NULL REFERENCES tenants(id),
  vehicle_id       UUID         NOT NULL REFERENCES vehicles(id),
  device_serial    VARCHAR(100) NOT NULL,
  device_type_code VARCHAR(100) NOT NULL,
  project_id       UUID         NOT NULL REFERENCES projects(id),
  install_task_id  UUID         REFERENCES tasks(id),
  uninstall_task_id UUID        REFERENCES tasks(id),
  installed_at     TIMESTAMPTZ  NOT NULL,
  uninstalled_at   TIMESTAMPTZ,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vid_vehicle_id     ON vehicle_installed_devices(vehicle_id);
CREATE INDEX idx_vid_device_serial  ON vehicle_installed_devices(device_serial);
CREATE INDEX idx_vid_project_id     ON vehicle_installed_devices(project_id);
CREATE INDEX idx_vid_tenant_id      ON vehicle_installed_devices(tenant_id);

COMMENT ON TABLE installation_completions IS 'Technician completion submission. Immutable evidence record.';
COMMENT ON TABLE vehicle_installed_devices IS 'Authoritative vehicle↔device relationship. Created only on successful completion.';
