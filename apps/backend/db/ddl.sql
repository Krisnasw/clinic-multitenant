-- Multi-Tenant Clinic Scheduling System - Database Schema
-- Timezone: Europe/Berlin (UTC+1/+2)
-- All timestamps stored in UTC, converted at application layer

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist"; -- For exclusion constraints on time ranges

-- ============================================================================
-- TENANTS
-- ============================================================================
CREATE TABLE tenants (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    timezone VARCHAR(50) NOT NULL DEFAULT 'Europe/Berlin',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tenants_created_at ON tenants(created_at);

-- ============================================================================
-- DOCTORS
-- ============================================================================
CREATE TABLE doctors (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    specialization VARCHAR(100),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_doctors_tenant_email UNIQUE (tenant_id, email)
);

CREATE INDEX idx_doctors_tenant_id ON doctors(tenant_id);
CREATE INDEX idx_doctors_tenant_active ON doctors(tenant_id, is_active) WHERE is_active = true;

-- ============================================================================
-- PATIENTS
-- ============================================================================
CREATE TABLE patients (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    date_of_birth DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_patients_tenant_id ON patients(tenant_id);
CREATE INDEX idx_patients_tenant_email ON patients(tenant_id, email) WHERE email IS NOT NULL;

-- ============================================================================
-- ROOMS
-- ============================================================================
CREATE TABLE rooms (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    room_number VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_rooms_tenant_number UNIQUE (tenant_id, room_number)
);

CREATE INDEX idx_rooms_tenant_id ON rooms(tenant_id);
CREATE INDEX idx_rooms_tenant_active ON rooms(tenant_id, is_active) WHERE is_active = true;

-- ============================================================================
-- DEVICES
-- ============================================================================
CREATE TABLE devices (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    device_type VARCHAR(50) NOT NULL, -- e.g., 'ultrasound', 'xray', 'ecg'
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_devices_tenant_id ON devices(tenant_id);
CREATE INDEX idx_devices_tenant_type ON devices(tenant_id, device_type);
CREATE INDEX idx_devices_tenant_active ON devices(tenant_id, is_active) WHERE is_active = true;

-- ============================================================================
-- SERVICES
-- ============================================================================
CREATE TABLE services (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    duration_min INTEGER NOT NULL CHECK (duration_min > 0),
    buffer_before_min INTEGER NOT NULL DEFAULT 0 CHECK (buffer_before_min >= 0),
    buffer_after_min INTEGER NOT NULL DEFAULT 0 CHECK (buffer_after_min >= 0),
    requires_room BOOLEAN NOT NULL DEFAULT true,
    requires_device BOOLEAN NOT NULL DEFAULT false,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_services_tenant_id ON services(tenant_id);
CREATE INDEX idx_services_tenant_active ON services(tenant_id, is_active) WHERE is_active = true;

-- ============================================================================
-- SERVICE_DOCTORS (Many-to-Many: which doctors can perform which services)
-- ============================================================================
CREATE TABLE service_doctors (
    service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (service_id, doctor_id)
);

CREATE INDEX idx_service_doctors_doctor_id ON service_doctors(doctor_id);

-- ============================================================================
-- SERVICE_DEVICES (Many-to-Many: which device types a service requires)
-- ============================================================================
CREATE TABLE service_devices (
    service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    device_type VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (service_id, device_type)
);

-- ============================================================================
-- WORKING_HOURS
-- ============================================================================
CREATE TABLE working_hours (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    weekday INTEGER NOT NULL CHECK (weekday >= 0 AND weekday <= 6), -- 0=Sunday, 6=Saturday
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_working_hours_time CHECK (start_time < end_time),
    CONSTRAINT uq_working_hours_doctor_weekday UNIQUE (doctor_id, weekday)
);

CREATE INDEX idx_working_hours_tenant_doctor ON working_hours(tenant_id, doctor_id);
CREATE INDEX idx_working_hours_doctor_weekday ON working_hours(doctor_id, weekday) WHERE is_active = true;

-- ============================================================================
-- BREAKS
-- ============================================================================
CREATE TYPE resource_type_enum AS ENUM ('doctor', 'room', 'device');

CREATE TABLE breaks (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    resource_type resource_type_enum NOT NULL,
    resource_id INTEGER NOT NULL, -- doctor_id, room_id, or device_id
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    reason VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_breaks_time CHECK (starts_at < ends_at)
);

CREATE INDEX idx_breaks_tenant_resource ON breaks(tenant_id, resource_type, resource_id);
CREATE INDEX idx_breaks_tenant_time ON breaks(tenant_id, starts_at, ends_at);
CREATE INDEX idx_breaks_doctor_time ON breaks(resource_type, resource_id, starts_at, ends_at) 
    WHERE resource_type = 'doctor';
CREATE INDEX idx_breaks_room_time ON breaks(resource_type, resource_id, starts_at, ends_at) 
    WHERE resource_type = 'room';

-- ============================================================================
-- APPOINTMENTS
-- ============================================================================
CREATE TABLE appointments (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_appointments_time CHECK (starts_at < ends_at)
);

-- Critical indexes for conflict detection and availability search
-- These support the 50k bookings/day requirement with peak traffic 09:00-11:00
CREATE INDEX idx_appointments_tenant_doctor_time ON appointments(tenant_id, doctor_id, starts_at, ends_at) 
    WHERE status != 'cancelled';
CREATE INDEX idx_appointments_tenant_room_time ON appointments(tenant_id, room_id, starts_at, ends_at) 
    WHERE status != 'cancelled';
CREATE INDEX idx_appointments_tenant_time ON appointments(tenant_id, starts_at, ends_at) 
    WHERE status != 'cancelled';
CREATE INDEX idx_appointments_doctor_date ON appointments(doctor_id, starts_at) 
    WHERE status != 'cancelled';
CREATE INDEX idx_appointments_patient ON appointments(tenant_id, patient_id, starts_at);

-- Exclusion constraint to prevent overlapping appointments for the same doctor
-- Uses btree_gist extension for range overlap detection
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE appointments ADD CONSTRAINT excl_doctor_time_overlap 
    EXCLUDE USING gist (
        doctor_id WITH =,
        tstzrange(starts_at, ends_at) WITH &&
    ) WHERE (status != 'cancelled');

-- Exclusion constraint to prevent overlapping appointments for the same room
ALTER TABLE appointments ADD CONSTRAINT excl_room_time_overlap 
    EXCLUDE USING gist (
        room_id WITH =,
        tstzrange(starts_at, ends_at) WITH &&
    ) WHERE (status != 'cancelled');

-- ============================================================================
-- APPOINTMENT_DEVICES (Many-to-Many: devices used in an appointment)
-- ============================================================================
CREATE TABLE appointment_devices (
    appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (appointment_id, device_id)
);

CREATE INDEX idx_appointment_devices_device_id ON appointment_devices(device_id);

-- Exclusion constraint to prevent overlapping appointments for the same device
-- This is more complex as it's a many-to-many relationship
CREATE TABLE appointment_device_conflicts (
    appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE RESTRICT,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (appointment_id, device_id)
);

CREATE INDEX idx_appt_device_conflicts_device_time ON appointment_device_conflicts(device_id, starts_at, ends_at);

ALTER TABLE appointment_device_conflicts ADD CONSTRAINT excl_device_time_overlap 
    EXCLUDE USING gist (
        device_id WITH =,
        tstzrange(starts_at, ends_at) WITH &&
    );

-- ============================================================================
-- PARTITIONING STRATEGY (Optional but recommended for scale)
-- ============================================================================
-- For 50k bookings/day, partitioning by month provides:
-- 1. Faster queries on recent data (most queries are for current/future)
-- 2. Easier archival of old data
-- 3. Better vacuum performance
-- 4. Index size management

-- Example: Convert appointments to partitioned table (requires PostgreSQL 10+)
-- This would be done during initial setup, shown here as reference:
/*
CREATE TABLE appointments_partitioned (
    LIKE appointments INCLUDING ALL
) PARTITION BY RANGE (starts_at);

-- Create partitions for each month
CREATE TABLE appointments_2025_09 PARTITION OF appointments_partitioned
    FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
CREATE TABLE appointments_2025_10 PARTITION OF appointments_partitioned
    FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');
-- ... continue for future months

-- Automated partition creation can be handled by pg_partman extension
*/

-- ============================================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_doctors_updated_at BEFORE UPDATE ON doctors
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_patients_updated_at BEFORE UPDATE ON patients
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rooms_updated_at BEFORE UPDATE ON rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_devices_updated_at BEFORE UPDATE ON devices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_services_updated_at BEFORE UPDATE ON services
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_working_hours_updated_at BEFORE UPDATE ON working_hours
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_breaks_updated_at BEFORE UPDATE ON breaks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_appointments_updated_at BEFORE UPDATE ON appointments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- ROW LEVEL SECURITY (Optional but recommended for multi-tenant isolation)
-- ============================================================================
-- Enable RLS on all tenant-scoped tables
-- This provides defense-in-depth beyond application-layer checks

ALTER TABLE doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE working_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE breaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

-- Create policies (example for doctors, repeat for other tables)
-- Assumes application sets current_setting('app.current_tenant_id')
CREATE POLICY tenant_isolation_policy ON doctors
    USING (tenant_id = current_setting('app.current_tenant_id')::INTEGER);

CREATE POLICY tenant_isolation_policy ON patients
    USING (tenant_id = current_setting('app.current_tenant_id')::INTEGER);

CREATE POLICY tenant_isolation_policy ON rooms
    USING (tenant_id = current_setting('app.current_tenant_id')::INTEGER);

CREATE POLICY tenant_isolation_policy ON devices
    USING (tenant_id = current_setting('app.current_tenant_id')::INTEGER);

CREATE POLICY tenant_isolation_policy ON services
    USING (tenant_id = current_setting('app.current_tenant_id')::INTEGER);

CREATE POLICY tenant_isolation_policy ON working_hours
    USING (tenant_id = current_setting('app.current_tenant_id')::INTEGER);

CREATE POLICY tenant_isolation_policy ON breaks
    USING (tenant_id = current_setting('app.current_tenant_id')::INTEGER);

CREATE POLICY tenant_isolation_policy ON appointments
    USING (tenant_id = current_setting('app.current_tenant_id')::INTEGER);

-- ============================================================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================================================
COMMENT ON TABLE appointments IS 'Core appointment table with exclusion constraints for doctor and room conflict prevention';
COMMENT ON CONSTRAINT excl_doctor_time_overlap ON appointments IS 'Prevents overlapping appointments for the same doctor using GiST index';
COMMENT ON CONSTRAINT excl_room_time_overlap ON appointments IS 'Prevents overlapping appointments for the same room using GiST index';
COMMENT ON INDEX idx_appointments_tenant_doctor_time IS 'Critical for availability search and conflict detection - supports 50k bookings/day';
COMMENT ON TABLE appointment_device_conflicts IS 'Denormalized table for device conflict detection with exclusion constraint';
