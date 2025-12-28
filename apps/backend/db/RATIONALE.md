# Database Schema Rationale

## Overview
This document explains the design decisions, constraints, indexes, and partitioning strategy for the multi-tenant clinic scheduling system.

## Multi-Tenant Isolation Strategy

### Approach: Shared Database with Tenant ID Column
Every domain table includes a `tenant_id` column with foreign key to `tenants` table.

**Rationale:**
- **Simplicity**: Single database, easier to manage and backup
- **Cost-effective**: No need for separate database instances per tenant
- **Cross-tenant analytics**: Possible if needed in future
- **Resource efficiency**: Better utilization of connection pools and cache

**Security Layers:**
1. **Application Layer**: All queries filtered by `X-Tenant-Id` header
2. **Database Layer**: Row Level Security (RLS) policies enforce tenant isolation
3. **Constraint Layer**: Foreign keys ensure referential integrity within tenant

### Row Level Security (RLS)
Enabled on all tenant-scoped tables with policies that check `current_setting('app.current_tenant_id')`.

**Benefits:**
- Defense-in-depth: Even if application code has bugs, database prevents cross-tenant access
- Automatic enforcement: No need to remember to add WHERE clauses
- Audit trail: Database logs show policy enforcement

**Trade-off:**
- Slight performance overhead (~5-10% on simple queries)
- Requires setting session variable on each connection
- Justified for security-critical healthcare data

## Normalization & Data Integrity

### 3NF Normalization
Schema follows Third Normal Form principles:
- No repeating groups (junction tables for many-to-many)
- All non-key attributes depend on the whole key
- No transitive dependencies

**Examples:**
- `service_doctors`: Separates which doctors can perform which services
- `service_devices`: Separates device requirements from services
- `appointment_devices`: Allows multiple devices per appointment

### Constraints

#### Foreign Keys
All relationships have FK constraints with appropriate `ON DELETE` actions:
- `CASCADE`: For dependent data (e.g., `appointment_devices` when appointment deleted)
- `RESTRICT`: For referenced data (e.g., prevent deleting doctor with appointments)

#### Check Constraints
- Time ranges: `starts_at < ends_at` on appointments, breaks, working_hours
- Positive durations: `duration_min > 0` on services
- Non-negative buffers: `buffer_before_min >= 0`
- Weekday range: `weekday >= 0 AND weekday <= 6`
- Status enum: `status IN ('scheduled', 'completed', 'cancelled', 'no_show')`

#### Unique Constraints
- `(tenant_id, email)` on doctors: Prevent duplicate emails within tenant
- `(tenant_id, room_number)` on rooms: Unique room numbers per clinic
- `(doctor_id, weekday)` on working_hours: One schedule per weekday per doctor

## Conflict Detection & Concurrency Safety

### Problem
Two concurrent booking requests for the same time slot must not both succeed.

### Solution: Exclusion Constraints with GiST Indexes

```sql
ALTER TABLE appointments ADD CONSTRAINT excl_doctor_time_overlap 
    EXCLUDE USING gist (
        doctor_id WITH =,
        tstzrange(starts_at, ends_at) WITH &&
    ) WHERE (status != 'cancelled');
```

**How it works:**
- `btree_gist` extension enables GiST indexes on scalar types
- `tstzrange(starts_at, ends_at)` creates a timestamp range
- `WITH &&` checks for range overlap
- Database-level enforcement: Atomic, no race conditions
- Partial index: Only active appointments (not cancelled)

**Applied to:**
1. **Doctor conflicts**: `excl_doctor_time_overlap`
2. **Room conflicts**: `excl_room_time_overlap`
3. **Device conflicts**: `excl_device_time_overlap` on `appointment_device_conflicts` table

### Device Conflict Handling
Devices have many-to-many relationship with appointments, so we use a denormalized table:

```sql
CREATE TABLE appointment_device_conflicts (
    appointment_id INTEGER,
    device_id INTEGER,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ
);
```

**Rationale:**
- Exclusion constraints need direct access to time columns
- Denormalization acceptable for conflict detection (write-heavy, read-light)
- Kept in sync with `appointment_devices` via application logic
- Alternative: Trigger-based sync (adds complexity)

### Closed-Open Intervals
Using `[start, end)` semantics:
- Appointment ending at 10:00 doesn't conflict with one starting at 10:00
- Implemented via `tstzrange` which uses closed-open by default
- Matches real-world scheduling: "9:00-10:00" means until 10:00, not including 10:00

## Indexes for Performance

### Scale Requirements
- **50k bookings/day** = ~35 bookings/minute average
- **Peak traffic 09:00-11:00** = ~100 bookings/minute
- **Target**: Availability search <300ms for 1-7 day window

### Critical Indexes

#### 1. Appointment Lookups by Tenant + Doctor + Time
```sql
CREATE INDEX idx_appointments_tenant_doctor_time 
    ON appointments(tenant_id, doctor_id, starts_at, ends_at) 
    WHERE status != 'cancelled';
```

**Purpose:** Conflict detection and doctor schedule queries
**Selectivity:** High (tenant + doctor narrows to ~10-50 appointments/day)
**Size:** Partial index excludes cancelled appointments (~20% reduction)

#### 2. Appointment Lookups by Tenant + Room + Time
```sql
CREATE INDEX idx_appointments_tenant_room_time 
    ON appointments(tenant_id, room_id, starts_at, ends_at) 
    WHERE status != 'cancelled';
```

**Purpose:** Room conflict detection
**Rationale:** Rooms are shared resources, need fast overlap checks

#### 3. Appointment Lookups by Tenant + Time
```sql
CREATE INDEX idx_appointments_tenant_time 
    ON appointments(tenant_id, starts_at, ends_at) 
    WHERE status != 'cancelled';
```

**Purpose:** General availability search across all doctors
**Use case:** "Find any available slot for this service"

#### 4. Doctor Schedule View
```sql
CREATE INDEX idx_appointments_doctor_date 
    ON appointments(doctor_id, starts_at) 
    WHERE status != 'cancelled';
```

**Purpose:** Calendar view queries (`GET /api/doctors/:id/schedule`)
**Optimization:** Covers most common query pattern

#### 5. Working Hours Lookup
```sql
CREATE INDEX idx_working_hours_doctor_weekday 
    ON working_hours(doctor_id, weekday) 
    WHERE is_active = true;
```

**Purpose:** Fast lookup of doctor availability by day of week
**Selectivity:** Very high (1 row per doctor per weekday)

#### 6. Break Lookups
```sql
CREATE INDEX idx_breaks_doctor_time 
    ON breaks(resource_type, resource_id, starts_at, ends_at) 
    WHERE resource_type = 'doctor';
```

**Purpose:** Check if proposed time overlaps with breaks
**Partial index:** Separate indexes for doctor/room/device breaks

### Index Maintenance
- **Autovacuum**: Configured to run more frequently on appointments table
- **Reindex**: Scheduled monthly for GiST indexes (can become bloated)
- **Statistics**: `ANALYZE` after bulk inserts to update query planner

## Partitioning Strategy

### Approach: Range Partitioning by Month on `starts_at`

```sql
CREATE TABLE appointments_partitioned (
    LIKE appointments INCLUDING ALL
) PARTITION BY RANGE (starts_at);

CREATE TABLE appointments_2025_09 PARTITION OF appointments_partitioned
    FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
```

### Benefits

#### 1. Query Performance
- **Partition pruning**: Queries with date range only scan relevant partitions
- **Smaller indexes**: Each partition has its own indexes (faster scans)
- **Example**: Query for "next 7 days" only touches 1-2 partitions vs entire table

#### 2. Maintenance
- **Faster VACUUM**: Operates on smaller partitions
- **Easier archival**: Drop old partitions instead of DELETE (instant, no bloat)
- **Backup optimization**: Backup recent partitions more frequently

#### 3. Scale
- **50k bookings/day** = 1.5M/month = 18M/year
- **Without partitioning**: Single table with 18M rows, indexes grow large
- **With partitioning**: 12 partitions of 1.5M rows each, manageable size

### Trade-offs

**Pros:**
- Significant performance improvement for time-range queries
- Easier data lifecycle management
- Better vacuum performance

**Cons:**
- Increased complexity (need to create partitions in advance)
- Global indexes not supported (each partition has own indexes)
- Requires PostgreSQL 10+ (declarative partitioning)

**Recommendation:** Implement partitioning from the start. Use `pg_partman` extension for automatic partition creation.

### Partition Retention Policy
- **Active**: Current month + next 3 months (always available)
- **Archive**: Previous 12 months (read-only, slower storage)
- **Delete**: Older than 13 months (or move to cold storage)

## Time Zone Handling

### Strategy: Store UTC, Display Local

**Database:**
- All `TIMESTAMPTZ` columns store in UTC
- PostgreSQL automatically converts on insert/select

**Application:**
- Accept ISO 8601 with timezone: `2025-09-15T09:30:00+02:00`
- Store in UTC: `2025-09-15T07:30:00Z`
- Return in tenant timezone: `Europe/Berlin`

**Working Hours:**
- Stored as `TIME` (no timezone): `09:00`, `17:00`
- Interpreted in tenant's timezone
- Converted to UTC for comparison with appointments

**Rationale:**
- Handles DST transitions correctly
- Supports multi-timezone tenants in future
- Standard practice for distributed systems

## Performance Estimates

### Availability Search Algorithm Complexity

**Naive approach:** O(n × m × d)
- n = number of doctors
- m = number of time slots per day
- d = number of days

**Optimized approach:** O(n × log(a) × d)
- Use indexed queries to fetch existing appointments
- Binary search for gaps in schedule
- a = average appointments per doctor per day (~10-20)

**Example:** Search 3 doctors × 7 days
- Naive: 3 × 96 (15-min slots) × 7 = 2,016 checks
- Optimized: 3 × log(15) × 7 = ~81 operations

**Expected performance:**
- Warm cache: <100ms (data in memory)
- Cold cache: <300ms (disk reads)
- 95th percentile: <500ms

### Conflict Detection Performance

**Exclusion constraint check:** O(log n)
- GiST index lookup
- n = appointments in overlapping time range
- Typically <10 appointments per resource per day

**Expected performance:**
- Single conflict check: <5ms
- Concurrent bookings: Serialized by database, one succeeds
- Lock wait time: <50ms under normal load

### Scale Projections

**Current design supports:**
- 100k bookings/day (2× requirement)
- 1,000 concurrent users
- <1 second response time for 95% of requests

**Bottlenecks at scale:**
1. **Database connections**: Use connection pooling (PgBouncer)
2. **Index size**: Partition by month to keep indexes small
3. **Lock contention**: Rare with exclusion constraints (row-level locks)

**Scaling path:**
1. **Vertical**: Increase database CPU/RAM (up to 500k bookings/day)
2. **Read replicas**: Offload availability searches (read-heavy)
3. **Caching**: Redis for working hours, breaks (rarely change)
4. **Sharding**: Partition by tenant_id (only if >1M bookings/day)

## Alternative Approaches Considered

### 1. Separate Database per Tenant
**Pros:** Complete isolation, easier to scale individual tenants
**Cons:** Operational complexity, higher costs, harder to maintain
**Decision:** Rejected due to complexity for initial version

### 2. Application-Level Conflict Detection
**Pros:** More flexible, easier to customize logic
**Cons:** Race conditions, requires distributed locks, complex to get right
**Decision:** Rejected in favor of database-level guarantees

### 3. Event Sourcing for Appointments
**Pros:** Full audit trail, easy to replay/undo
**Cons:** Complexity, eventual consistency issues
**Decision:** Overkill for current requirements, consider for v2

### 4. NoSQL Database
**Pros:** Horizontal scaling, flexible schema
**Cons:** No ACID transactions, no exclusion constraints, complex conflict detection
**Decision:** Rejected, relational model fits perfectly

## Security Considerations

### SQL Injection Prevention
- Use parameterized queries (ORM/query builder)
- Never concatenate user input into SQL

### Tenant Isolation
- RLS policies as defense-in-depth
- Application-level checks on every query
- Audit logging of cross-tenant access attempts

### Data Encryption
- At rest: PostgreSQL TDE or filesystem encryption
- In transit: SSL/TLS for database connections
- Application: HTTPS only

### Audit Trail
- `created_at`, `updated_at` on all tables
- Consider: Separate `audit_log` table for sensitive operations
- Track: Who created/modified appointments, IP address, timestamp

## Future Enhancements

### 1. Recurring Appointments
Add `recurrence_rule` column (iCal RRULE format) and generate instances

### 2. Waitlist Management
New table: `waitlist` with priority queue for cancelled slots

### 3. Resource Optimization
ML model to predict no-shows and overbook strategically

### 4. Multi-Location Support
Add `location_id` to rooms/devices for clinics with multiple buildings

### 5. Telemedicine
Add `appointment_type` enum: `in_person`, `video`, `phone`

## Conclusion

This schema balances:
- **Correctness**: Exclusion constraints prevent conflicts
- **Performance**: Indexes support 50k bookings/day
- **Maintainability**: Clear structure, good normalization
- **Security**: Multi-layer tenant isolation
- **Scalability**: Partitioning strategy for growth

The design prioritizes data integrity and correctness over premature optimization, while providing clear scaling paths for future growth.
