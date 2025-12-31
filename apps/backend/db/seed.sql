-- Seed data for Multi-Tenant Clinic Scheduling System
-- Provides realistic test data for manual QA and development

-- Clean existing data (in reverse order of dependencies)
TRUNCATE TABLE appointment_device_conflicts CASCADE;
TRUNCATE TABLE appointment_devices CASCADE;
TRUNCATE TABLE appointments CASCADE;
TRUNCATE TABLE breaks CASCADE;
TRUNCATE TABLE working_hours CASCADE;
TRUNCATE TABLE service_devices CASCADE;
TRUNCATE TABLE service_doctors CASCADE;
TRUNCATE TABLE services CASCADE;
TRUNCATE TABLE devices CASCADE;
TRUNCATE TABLE rooms CASCADE;
TRUNCATE TABLE patients CASCADE;
TRUNCATE TABLE doctors CASCADE;
TRUNCATE TABLE tenants CASCADE;

-- Reset sequences
ALTER SEQUENCE tenants_id_seq RESTART WITH 1;
ALTER SEQUENCE doctors_id_seq RESTART WITH 1;
ALTER SEQUENCE patients_id_seq RESTART WITH 1;
ALTER SEQUENCE rooms_id_seq RESTART WITH 1;
ALTER SEQUENCE devices_id_seq RESTART WITH 1;
ALTER SEQUENCE services_id_seq RESTART WITH 1;
ALTER SEQUENCE working_hours_id_seq RESTART WITH 1;
ALTER SEQUENCE breaks_id_seq RESTART WITH 1;
ALTER SEQUENCE appointments_id_seq RESTART WITH 1;

-- ============================================================================
-- TENANTS
-- ============================================================================
INSERT INTO tenants (id, name, timezone) VALUES
(1, 'Berlin Medical Center', 'Europe/Berlin'),
(2, 'Munich Health Clinic', 'Europe/Berlin');

-- ============================================================================
-- DOCTORS
-- ============================================================================
INSERT INTO doctors (id, tenant_id, first_name, last_name, email, specialization, is_active) VALUES
-- Tenant 1 (Berlin)
(1, 1, 'Anna', 'Schmidt', 'anna.schmidt@berlin-med.de', 'General Practice', true),
(2, 1, 'Thomas', 'Müller', 'thomas.mueller@berlin-med.de', 'Cardiology', true),
(3, 1, 'Sarah', 'Weber', 'sarah.weber@berlin-med.de', 'Dermatology', true),
(4, 1, 'Michael', 'Fischer', 'michael.fischer@berlin-med.de', 'Orthopedics', true),
-- Tenant 2 (Munich)
(5, 2, 'Julia', 'Becker', 'julia.becker@munich-health.de', 'General Practice', true),
(6, 2, 'Klaus', 'Wagner', 'klaus.wagner@munich-health.de', 'Pediatrics', true);

-- ============================================================================
-- PATIENTS
-- ============================================================================
INSERT INTO patients (id, tenant_id, first_name, last_name, email, phone, date_of_birth) VALUES
-- Tenant 1 (Berlin)
(1, 1, 'Max', 'Hoffmann', 'max.hoffmann@email.de', '+49 30 12345678', '1985-03-15'),
(2, 1, 'Emma', 'Schneider', 'emma.schneider@email.de', '+49 30 23456789', '1990-07-22'),
(3, 1, 'Leon', 'Bauer', 'leon.bauer@email.de', '+49 30 34567890', '1978-11-08'),
(4, 1, 'Sophie', 'Koch', 'sophie.koch@email.de', '+49 30 45678901', '1995-01-30'),
(5, 1, 'Felix', 'Richter', 'felix.richter@email.de', '+49 30 56789012', '1982-09-14'),
-- Tenant 2 (Munich)
(6, 2, 'Lena', 'Zimmermann', 'lena.zimmermann@email.de', '+49 89 12345678', '1988-05-20'),
(7, 2, 'Paul', 'Krüger', 'paul.kruger@email.de', '+49 89 23456789', '1992-12-03');

-- ============================================================================
-- ROOMS
-- ============================================================================
INSERT INTO rooms (id, tenant_id, name, room_number, is_active) VALUES
-- Tenant 1 (Berlin)
(1, 1, 'Examination Room 1', '101', true),
(2, 1, 'Examination Room 2', '102', true),
(3, 1, 'Examination Room 3', '103', true),
(4, 1, 'Cardiology Suite', '201', true),
(5, 1, 'Procedure Room', '301', true),
-- Tenant 2 (Munich)
(6, 2, 'Consultation Room A', 'A1', true),
(7, 2, 'Consultation Room B', 'A2', true);

-- ============================================================================
-- DEVICES
-- ============================================================================
INSERT INTO devices (id, tenant_id, name, device_type, is_active) VALUES
-- Tenant 1 (Berlin)
(1, 1, 'ECG Machine 1', 'ecg', true),
(2, 1, 'ECG Machine 2', 'ecg', true),
(3, 1, 'Ultrasound Scanner', 'ultrasound', true),
(4, 1, 'X-Ray Machine', 'xray', true),
(5, 1, 'Dermatoscope', 'dermatoscope', true),
-- Tenant 2 (Munich)
(6, 2, 'ECG Machine', 'ecg', true),
(7, 2, 'Pediatric Scale', 'scale', true);

-- ============================================================================
-- SERVICES
-- ============================================================================
INSERT INTO services (id, tenant_id, name, description, duration_min, buffer_before_min, buffer_after_min, requires_room, requires_device, is_active) VALUES
-- Tenant 1 (Berlin)
(1, 1, 'General Consultation', 'Standard medical consultation', 30, 5, 5, true, false, true),
(2, 1, 'ECG Examination', 'Electrocardiogram test', 45, 10, 10, true, true, true),
(3, 1, 'Dermatology Screening', 'Skin examination with dermatoscope', 30, 5, 10, true, true, true),
(4, 1, 'Cardiac Consultation', 'Specialized cardiology consultation', 60, 10, 15, true, false, true),
(5, 1, 'Ultrasound Scan', 'Diagnostic ultrasound imaging', 45, 10, 10, true, true, true),
(6, 1, 'Follow-up Visit', 'Quick follow-up appointment', 15, 0, 5, true, false, true),
-- Tenant 2 (Munich)
(7, 2, 'General Consultation', 'Standard medical consultation', 30, 5, 5, true, false, true),
(8, 2, 'Pediatric Check-up', 'Child health examination', 45, 10, 10, true, true, true);

-- ============================================================================
-- SERVICE_DOCTORS (which doctors can perform which services)
-- ============================================================================
INSERT INTO service_doctors (service_id, doctor_id) VALUES
-- Dr. Anna Schmidt (General Practice)
(1, 1), (6, 1),
-- Dr. Thomas Müller (Cardiology)
(2, 2), (4, 2), (5, 2),
-- Dr. Sarah Weber (Dermatology)
(1, 3), (3, 3), (6, 3),
-- Dr. Michael Fischer (Orthopedics)
(1, 4), (5, 4), (6, 4),
-- Dr. Julia Becker (Munich - General Practice)
(7, 5),
-- Dr. Klaus Wagner (Munich - Pediatrics)
(7, 6), (8, 6);

-- ============================================================================
-- SERVICE_DEVICES (which device types services require)
-- ============================================================================
INSERT INTO service_devices (service_id, device_type) VALUES
(2, 'ecg'),           -- ECG Examination needs ECG machine
(3, 'dermatoscope'),  -- Dermatology Screening needs dermatoscope
(5, 'ultrasound'),    -- Ultrasound Scan needs ultrasound machine
(8, 'scale');         -- Pediatric Check-up needs scale

-- ============================================================================
-- WORKING_HOURS (Monday=1, Tuesday=2, ..., Sunday=0)
-- ============================================================================
INSERT INTO working_hours (tenant_id, doctor_id, weekday, start_time, end_time, is_active) VALUES
-- Dr. Anna Schmidt - Monday to Friday, 8:00-17:00
(1, 1, 1, '08:00', '17:00', true),
(1, 1, 2, '08:00', '17:00', true),
(1, 1, 3, '08:00', '17:00', true),
(1, 1, 4, '08:00', '17:00', true),
(1, 1, 5, '08:00', '17:00', true),

-- Dr. Thomas Müller - Monday to Friday, 9:00-18:00
(1, 2, 1, '09:00', '18:00', true),
(1, 2, 2, '09:00', '18:00', true),
(1, 2, 3, '09:00', '18:00', true),
(1, 2, 4, '09:00', '18:00', true),
(1, 2, 5, '09:00', '18:00', true),

-- Dr. Sarah Weber - Monday, Wednesday, Friday, 8:00-16:00
(1, 3, 1, '08:00', '16:00', true),
(1, 3, 3, '08:00', '16:00', true),
(1, 3, 5, '08:00', '16:00', true),

-- Dr. Michael Fischer - Tuesday to Saturday, 10:00-19:00
(1, 4, 2, '10:00', '19:00', true),
(1, 4, 3, '10:00', '19:00', true),
(1, 4, 4, '10:00', '19:00', true),
(1, 4, 5, '10:00', '19:00', true),
(1, 4, 6, '10:00', '19:00', true),

-- Dr. Julia Becker (Munich) - Monday to Friday, 8:00-16:00
(2, 5, 1, '08:00', '16:00', true),
(2, 5, 2, '08:00', '16:00', true),
(2, 5, 3, '08:00', '16:00', true),
(2, 5, 4, '08:00', '16:00', true),
(2, 5, 5, '08:00', '16:00', true),

-- Dr. Klaus Wagner (Munich) - Monday to Friday, 9:00-17:00
(2, 6, 1, '09:00', '17:00', true),
(2, 6, 2, '09:00', '17:00', true),
(2, 6, 3, '09:00', '17:00', true),
(2, 6, 4, '09:00', '17:00', true),
(2, 6, 5, '09:00', '17:00', true);

-- ============================================================================
-- BREAKS (lunch breaks and other scheduled breaks)
-- ============================================================================
-- Lunch breaks for next week (adjust dates as needed for testing)
INSERT INTO breaks (tenant_id, resource_type, resource_id, starts_at, ends_at, reason) VALUES
-- Dr. Anna Schmidt lunch breaks (12:00-13:00)
(1, 'doctor', 1, '2025-12-29 12:00:00+01', '2025-12-29 13:00:00+01', 'Lunch break'),
(1, 'doctor', 1, '2025-12-30 12:00:00+01', '2025-12-30 13:00:00+01', 'Lunch break'),
(1, 'doctor', 1, '2025-12-31 12:00:00+01', '2025-12-31 13:00:00+01', 'Lunch break'),
(1, 'doctor', 1, '2026-01-02 12:00:00+01', '2026-01-02 13:00:00+01', 'Lunch break'),
(1, 'doctor', 1, '2026-01-03 12:00:00+01', '2026-01-03 13:00:00+01', 'Lunch break'),

-- Dr. Thomas Müller lunch breaks (13:00-14:00)
(1, 'doctor', 2, '2025-12-29 13:00:00+01', '2025-12-29 14:00:00+01', 'Lunch break'),
(1, 'doctor', 2, '2025-12-30 13:00:00+01', '2025-12-30 14:00:00+01', 'Lunch break'),
(1, 'doctor', 2, '2025-12-31 13:00:00+01', '2025-12-31 14:00:00+01', 'Lunch break'),
(1, 'doctor', 2, '2026-01-02 13:00:00+01', '2026-01-02 14:00:00+01', 'Lunch break'),
(1, 'doctor', 2, '2026-01-03 13:00:00+01', '2026-01-03 14:00:00+01', 'Lunch break');

-- ============================================================================
-- SAMPLE APPOINTMENTS (for testing calendar view)
-- ============================================================================
-- Appointments for next week
INSERT INTO appointments (tenant_id, doctor_id, patient_id, service_id, room_id, starts_at, ends_at, status, notes) VALUES
-- Monday 2025-12-29
(1, 1, 1, 1, 1, '2025-12-29 09:00:00+01', '2025-12-29 09:30:00+01', 'scheduled', 'Regular check-up'),
(1, 1, 2, 1, 1, '2025-12-29 10:00:00+01', '2025-12-29 10:30:00+01', 'scheduled', 'Follow-up consultation'),
(1, 2, 3, 2, 4, '2025-12-29 10:00:00+01', '2025-12-29 10:45:00+01', 'scheduled', 'ECG test'),
(1, 3, 4, 3, 2, '2025-12-29 09:00:00+01', '2025-12-29 09:30:00+01', 'scheduled', 'Skin screening'),

-- Tuesday 2025-12-30
(1, 1, 5, 1, 1, '2025-12-30 08:30:00+01', '2025-12-30 09:00:00+01', 'scheduled', 'New patient consultation'),
(1, 2, 1, 4, 4, '2025-12-30 09:30:00+01', '2025-12-30 10:30:00+01', 'scheduled', 'Cardiology consultation'),
(1, 4, 2, 5, 5, '2025-12-30 11:00:00+01', '2025-12-30 11:45:00+01', 'scheduled', 'Knee ultrasound'),

-- Wednesday 2025-12-31
(1, 1, 3, 6, 1, '2025-12-31 09:00:00+01', '2025-12-31 09:15:00+01', 'scheduled', 'Quick follow-up'),
(1, 3, 5, 3, 2, '2025-12-31 10:00:00+01', '2025-12-31 10:30:00+01', 'scheduled', 'Mole check'),

-- Munich clinic appointments
(2, 5, 6, 7, 6, '2025-12-29 09:00:00+01', '2025-12-29 09:30:00+01', 'scheduled', 'General consultation'),
(2, 6, 7, 8, 7, '2025-12-29 10:00:00+01', '2025-12-29 10:45:00+01', 'scheduled', 'Child check-up');

-- ============================================================================
-- APPOINTMENT_DEVICES (link devices to appointments that need them)
-- ============================================================================
INSERT INTO appointment_devices (appointment_id, device_id) VALUES
(3, 1),  -- ECG test uses ECG Machine 1
(4, 5),  -- Skin screening uses Dermatoscope
(7, 3),  -- Ultrasound uses Ultrasound Scanner
(9, 5),  -- Mole check uses Dermatoscope
(11, 7); -- Pediatric check-up uses Pediatric Scale

-- ============================================================================
-- APPOINTMENT_DEVICE_CONFLICTS (sync with appointment_devices for conflict detection)
-- ============================================================================
INSERT INTO appointment_device_conflicts (appointment_id, device_id, starts_at, ends_at)
SELECT ad.appointment_id, ad.device_id, a.starts_at, a.ends_at
FROM appointment_devices ad
JOIN appointments a ON a.id = ad.appointment_id;

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================
-- Uncomment to verify data:

-- SELECT 'Tenants' as table_name, COUNT(*) as count FROM tenants
-- UNION ALL SELECT 'Doctors', COUNT(*) FROM doctors
-- UNION ALL SELECT 'Patients', COUNT(*) FROM patients
-- UNION ALL SELECT 'Rooms', COUNT(*) FROM rooms
-- UNION ALL SELECT 'Devices', COUNT(*) FROM devices
-- UNION ALL SELECT 'Services', COUNT(*) FROM services
-- UNION ALL SELECT 'Working Hours', COUNT(*) FROM working_hours
-- UNION ALL SELECT 'Breaks', COUNT(*) FROM breaks
-- UNION ALL SELECT 'Appointments', COUNT(*) FROM appointments;

-- Show appointments with doctor and patient names:
-- SELECT 
--     a.id,
--     t.name as clinic,
--     d.first_name || ' ' || d.last_name as doctor,
--     p.first_name || ' ' || p.last_name as patient,
--     s.name as service,
--     a.starts_at,
--     a.ends_at,
--     a.status
-- FROM appointments a
-- JOIN tenants t ON t.id = a.tenant_id
-- JOIN doctors d ON d.id = a.doctor_id
-- JOIN patients p ON p.id = a.patient_id
-- JOIN services s ON s.id = a.service_id
-- ORDER BY a.starts_at;
-- ============================================================================
-- UPDATE SEQUENCES to continue from the last inserted ID
-- ============================================================================
SELECT setval('tenants_id_seq', (SELECT MAX(id) FROM tenants));
SELECT setval('doctors_id_seq', (SELECT MAX(id) FROM doctors));
SELECT setval('patients_id_seq', (SELECT MAX(id) FROM patients));
SELECT setval('rooms_id_seq', (SELECT MAX(id) FROM rooms));
SELECT setval('devices_id_seq', (SELECT MAX(id) FROM devices));
SELECT setval('services_id_seq', (SELECT MAX(id) FROM services));
SELECT setval('working_hours_id_seq', (SELECT MAX(id) FROM working_hours));
SELECT setval('breaks_id_seq', (SELECT MAX(id) FROM breaks));
SELECT setval('appointments_id_seq', (SELECT MAX(id) FROM appointments));