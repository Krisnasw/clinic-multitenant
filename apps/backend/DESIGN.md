# Multi-Tenant Clinic Scheduling System - Design Document

## Executive Summary

This document outlines the architectural decisions, trade-offs, and implementation details for a multi-tenant clinic scheduling system designed to handle **50,000 bookings per day** with peak traffic during 09:00-11:00. The system prevents double bookings through multiple layers of conflict detection and ensures data isolation across tenants.

---

## 1. Architecture Overview

### 1.1 Technology Stack

- **Backend Framework**: NestJS (Node.js/TypeScript)
- **Database**: PostgreSQL 14+ with btree_gist extension
- **ORM**: Prisma
- **Caching**: Redis (optional, for performance optimization)
- **Runtime**: Bun (faster than Node.js for development)

**Rationale**: NestJS provides excellent structure for domain-driven design, while PostgreSQL offers advanced features like exclusion constraints and GIST indexes for time-range queries.

### 1.2 Architectural Patterns

- **Domain-Driven Design (DDD)**: Clear separation between domain logic, application services, and infrastructure
- **Repository Pattern**: Abstracts data access, enabling easier testing and potential database changes
- **CQRS-lite**: Read and write operations separated at the service layer
- **Multi-layered Defense**: Conflict detection at application, database, and constraint levels

---

## 2. Core Design Decisions

### 2.1 Multi-Tenant Isolation Strategy

**Decision**: Row-Level Security (RLS) + Application-Level Enforcement

**Implementation**:
```typescript
// Every query includes tenant_id filter
WHERE tenant_id = ? AND ...
```

**Layers of Protection**:
1. **Application Layer**: `TenantGuard` validates `X-Tenant-Id` header on every request
2. **Repository Layer**: All queries automatically include `tenantId` filter
3. **Database Layer**: Foreign key constraints with `ON DELETE CASCADE` for tenant cleanup
4. **Future Enhancement**: PostgreSQL RLS policies for defense-in-depth

**Trade-off**: 
- ✅ Simple to implement and understand
- ✅ Works with any ORM
- ❌ Requires discipline to always include tenant_id
- ❌ No database-level enforcement (yet)

**Alternative Considered**: Separate database per tenant
- Rejected due to operational complexity and cost at scale

### 2.2 Conflict Detection Strategy

**Decision**: Multi-Layer Conflict Prevention

**Layer 1 - Application Logic** (`ConflictDetectionService`):
```typescript
async checkConflicts(
  tenantId, doctorId, roomId, deviceIds, timeSlot, service
): Promise<ConflictResult>
```

Checks for:
- Doctor availability (no overlapping appointments)
- Room availability
- Device availability
- Break conflicts
- Buffer time violations
- Working hours compliance

**Complexity**: O(n) where n = number of existing appointments in time range
- Optimized with database indexes on `(tenant_id, doctor_id, starts_at)`
- Typical n = 10-20 appointments per doctor per day

**Layer 2 - Database Exclusion Constraints**:
```sql
-- Prevent doctor double-booking at database level
ALTER TABLE appointments ADD CONSTRAINT excl_doctor_time_overlap 
  EXCLUDE USING gist (
    tenant_id WITH =,
    doctor_id WITH =,
    tstzrange(starts_at, ends_at) WITH &&
  ) WHERE (status != 'cancelled');

-- Prevent room double-booking
ALTER TABLE appointments ADD CONSTRAINT excl_room_time_overlap 
  EXCLUDE USING gist (
    tenant_id WITH =,
    room_id WITH =,
    tstzrange(starts_at, ends_at) WITH &&
  ) WHERE (status != 'cancelled');

-- Prevent device conflicts
ALTER TABLE appointment_device_conflicts 
  ADD CONSTRAINT excl_device_time_overlap 
  EXCLUDE USING gist (
    tenant_id WITH =,
    device_id WITH =,
    tstzrange(starts_at, ends_at) WITH &&
  );
```

**Why Exclusion Constraints?**
- Atomic conflict detection at database level
- Prevents race conditions even under high concurrency
- PostgreSQL-specific but extremely reliable
- Performance: O(log n) lookup using GIST index

**Layer 3 - Transaction Isolation**:
```typescript
@ResilientDatabase()
async createAppointment(...) {
  return await this.prisma.$transaction(async (tx) => {
    // All checks and inserts in single transaction
  });
}
```

**Trade-off**:
- ✅ Bulletproof conflict prevention
- ✅ Handles concurrent requests correctly
- ❌ PostgreSQL-specific (not portable to MySQL/SQLite)
- ❌ Slightly more complex error handling

### 2.3 Availability Search Algorithm

**Algorithm**: Gap-Finding with Working Hours Filtering

```typescript
async findAvailableSlots(
  serviceId, tenantId, from, to, limit, doctorIds?
): Promise<AvailableSlot[]>
```

**Complexity Analysis**:
- **Time**: O(d × n × log(a))
  - d = number of days in search range (typically 1-7)
  - n = number of eligible doctors (typically 1-10)
  - a = appointments per doctor per day (~10-20)
  - log(a) from binary search in sorted appointments
- **Space**: O(d × n × s) where s = average slots per day (~20-30)

**Performance Target**: <300ms for 7-day search with 10 doctors

**Optimization Strategies**:
1. **Early Termination**: Stop searching once `limit` slots found
2. **Index Usage**: Queries use `idx_appointments_tenant_doctor_time`
3. **Parallel Search**: Could parallelize across doctors (future enhancement)
4. **Caching**: Cache working hours (rarely change)

**Algorithm Steps**:
1. Get eligible doctors for service
2. Filter by `doctorIds` if provided
3. For each doctor:
   - Get working days in range
   - For each working day:
     - Get working hours
     - Get existing appointments
     - Get breaks
     - Find gaps ≥ (duration + buffers)
     - Convert gaps to available slots
4. Sort by start time, return top N

**Trade-off**:
- ✅ Accurate results respecting all constraints
- ✅ Reasonable performance for typical use cases
- ❌ Could be slow for very long date ranges (mitigated by 30-day limit)
- ❌ No precomputation (considered but rejected due to complexity)

### 2.4 Timezone Handling

**Decision**: Store UTC, Convert at Edges

**Implementation**:
- Database: All timestamps in `TIMESTAMPTZ` (UTC)
- Working hours: Stored as `TIME` (local time, timezone-agnostic)
- Tenant: Has `timezone` field (e.g., "Europe/Berlin")
- Conversion: Use `date-fns-tz` for timezone conversions

```typescript
// Convert to tenant timezone for validation
const zonedStart = toZonedTime(timeSlot.start, timezone);
const appointmentStart = getTimeString(zonedStart); // "14:00"

// Compare with working hours (stored as local time)
const whStart = extractTimeString(workingHours.startTime); // "08:00"
```

**Rationale**:
- UTC storage prevents DST issues
- Local time for working hours is intuitive (doctor works 9-5, not 7-3 UTC)
- Tenant timezone allows proper display and validation

**Trade-off**:
- ✅ Handles DST transitions correctly
- ✅ Supports multi-timezone deployments
- ❌ Requires careful conversion at boundaries
- ❌ More complex than naive local time storage

---

## 3. Scale Considerations

### 3.1 Target Load: 50,000 Bookings/Day

**Peak Traffic**: 09:00-11:00 (assume 40% of daily traffic)
- Peak bookings: 20,000 in 2 hours = 2.78 bookings/second
- With 10x safety margin: ~30 bookings/second

**Database Capacity**:
- PostgreSQL can handle 1000+ TPS on modest hardware
- Our write load: ~30 TPS (well within capacity)
- Read load (availability searches): ~100-300 TPS (also manageable)

### 3.2 Index Strategy

**Critical Indexes**:
```sql
-- Appointment lookups by doctor and time
CREATE INDEX idx_appointments_tenant_doctor_time 
  ON appointments (tenant_id, doctor_id, starts_at);

-- Appointment lookups by room and time
CREATE INDEX idx_appointments_tenant_room_time 
  ON appointments (tenant_id, room_id, starts_at);

-- Break lookups
CREATE INDEX idx_breaks_tenant_resource 
  ON breaks (tenant_id, resource_type, resource_id);

CREATE INDEX idx_breaks_tenant_time 
  ON breaks (tenant_id, starts_at, ends_at);

-- GIST indexes for exclusion constraints
CREATE INDEX idx_appointments_doctor_time_gist 
  ON appointments USING gist (
    tenant_id, doctor_id, 
    tstzrange(starts_at, ends_at)
  );
```

**Index Selectivity**:
- `tenant_id` first: High selectivity (100-1000 tenants)
- `doctor_id` second: Medium selectivity (10-50 doctors per tenant)
- `starts_at` third: High selectivity (time-based queries)

**Estimated Index Size** (for 1M appointments):
- B-tree indexes: ~50-100 MB each
- GIST indexes: ~100-200 MB each
- Total: ~500 MB (fits in RAM on modern servers)

### 3.3 Query Performance

**Availability Search** (most complex query):
```sql
-- Simplified version
SELECT * FROM appointments
WHERE tenant_id = ? 
  AND doctor_id = ?
  AND starts_at >= ?
  AND starts_at <= ?
  AND status != 'cancelled'
ORDER BY starts_at;
```

**Execution Plan**:
- Index Scan on `idx_appointments_tenant_doctor_time`
- Estimated rows: 10-50 (one week of appointments)
- Execution time: <5ms

**Conflict Check Query**:
```sql
SELECT * FROM appointments
WHERE tenant_id = ?
  AND doctor_id = ?
  AND starts_at < ?
  AND ends_at > ?
  AND status != 'cancelled';
```

**Execution Plan**:
- Index Scan on `idx_appointments_tenant_doctor_time`
- Estimated rows: 0-2 (overlapping appointments)
- Execution time: <2ms

### 3.4 Caching Strategy

**What to Cache**:
1. **Working Hours** (TTL: 1 hour)
   - Rarely change
   - Frequently accessed
   - Key: `working_hours:doctor:{id}`

2. **Service Definitions** (TTL: 1 hour)
   - Rarely change
   - Accessed on every booking
   - Key: `service:{id}`

3. **Tenant Settings** (TTL: 1 hour)
   - Rarely change
   - Accessed on every request
   - Key: `tenant:{id}`

**What NOT to Cache**:
- Appointments (change frequently)
- Availability results (time-sensitive, complex invalidation)

**Cache Hit Rate Target**: 80%+ for working hours and services

### 3.5 Partitioning Strategy (Future Enhancement)

**Considered**: Partition appointments by month
```sql
CREATE TABLE appointments_2025_01 
  PARTITION OF appointments
  FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
```

**Benefits**:
- Faster queries (smaller table scans)
- Easier archival (drop old partitions)
- Better vacuum performance

**Deferred Because**:
- Current scale doesn't require it
- Adds operational complexity
- Can be added later without schema changes

---

## 4. Resilience Patterns

### 4.1 Circuit Breaker

**Implementation**: `nestjs-resilience` library

```typescript
@ResilientDatabase()
async createAppointment(...) { }
```

**Configuration**:
- Timeout: 5 seconds
- Max retries: 2
- Error threshold: 50%
- Circuit open duration: 30 seconds

**Rationale**: Prevents cascading failures if database becomes slow

### 4.2 Idempotency

**Implementation**: `IdempotencyInterceptor`

```typescript
@UseInterceptors(IdempotencyInterceptor)
async create(@Headers('X-Idempotency-Key') key: string) { }
```

**Storage**: Redis with 24-hour TTL
**Key Format**: `idempotency:{tenant_id}:{key}`

**Behavior**:
- First request: Process normally, cache result
- Duplicate request: Return cached result (201 status)
- Expired key: Process as new request

---

## 5. Testing Strategy

### 5.1 Unit Tests

**Coverage**: Core domain logic
- Conflict detection algorithms
- Time slot calculations
- Buffer time validation
- Working hours checks

**Example**:
```typescript
describe('ConflictDetectionService', () => {
  it('should detect overlapping appointments', async () => {
    // Test implementation
  });
});
```

### 5.2 Integration Tests

**Coverage**: Database interactions
- Exclusion constraint enforcement
- Transaction isolation
- Index usage

### 5.3 E2E Tests

**Coverage**: Full API flows
- Concurrent booking attempts (critical!)
- Multi-tenant isolation
- Idempotency
- Error handling

**Key Test** (`concurrent-booking.e2e.spec.ts`):
```typescript
it('should prevent double booking when two requests are made simultaneously', async () => {
  const [response1, response2] = await Promise.all([
    createAppointment(slot),
    createAppointment(slot),
  ]);
  
  const statuses = [response1.status, response2.status].sort();
  expect(statuses).toEqual([201, 409]); // One succeeds, one fails
});
```

---

## 6. Security Considerations

### 6.1 Tenant Isolation

**Enforcement Points**:
1. API Gateway: Validates `X-Tenant-Id` header
2. Guards: `TenantGuard` on all controllers
3. Repositories: All queries include `tenant_id`
4. Database: Foreign key constraints

**Audit Trail**:
- All tables have `created_at`, `updated_at`
- Future: Separate audit log table

### 6.2 Input Validation

**Layers**:
1. DTO validation (class-validator)
2. Business rule validation (ValidationService)
3. Database constraints

**Example**:
```typescript
class CreateAppointmentDto {
  @IsInt()
  @Min(1)
  doctorId: number;
  
  @IsDateString()
  startsAt: string;
}
```

---

## 7. Trade-offs and Future Enhancements

### 7.1 Current Limitations

1. **No Recurring Appointments**: Each appointment is independent
   - **Future**: Add `recurrence_rule` column (iCal RRULE format)

2. **No Waitlist**: Cancelled slots not automatically filled
   - **Future**: Waitlist table with priority queue

3. **No Overbooking**: Strict 1:1 resource allocation
   - **Future**: Configurable overbooking percentage

4. **No Multi-Location**: Single location per tenant
   - **Future**: Add `location_id` to rooms/devices

### 7.2 Performance Optimizations (Not Yet Implemented)

1. **Availability Precomputation**: 
   - Cache next 7 days of availability per doctor
   - Invalidate on appointment create/cancel
   - **Trade-off**: Faster reads, complex invalidation

2. **Read Replicas**:
   - Route availability searches to read replica
   - **Trade-off**: Better performance, eventual consistency

3. **GraphQL Subscriptions**:
   - Real-time availability updates
   - **Trade-off**: Better UX, more complex infrastructure

---

## 8. Monitoring and Observability

### 8.1 Key Metrics

**Application Metrics**:
- Appointment creation rate (bookings/second)
- Availability search latency (p50, p95, p99)
- Conflict detection rate (%)
- Cache hit rate (%)

**Database Metrics**:
- Query execution time
- Index usage statistics
- Connection pool utilization
- Lock wait time

**Business Metrics**:
- Bookings per tenant per day
- Peak hour utilization
- Cancellation rate

### 8.2 Logging

**Structured Logging** (JSON format):
```typescript
{
  "level": "info",
  "timestamp": "2025-12-28T21:00:00Z",
  "tenantId": 1,
  "userId": 123,
  "action": "appointment.created",
  "appointmentId": 456,
  "duration": 45
}
```

**Log Levels**:
- ERROR: Unhandled exceptions, constraint violations
- WARN: Business rule violations, high latency
- INFO: Successful operations
- DEBUG: Detailed execution flow

---

## 9. Deployment Considerations

### 9.1 Environment Configuration

**Required Environment Variables**:
- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string (optional)
- `APP_TIMEZONE`: Default timezone (Europe/Berlin)
- `PORT`: API server port (3001)

### 9.2 Database Migrations

**Strategy**: Prisma migrations + custom SQL for exclusion constraints

```bash
# Run Prisma migrations
bun run prisma:migrate:deploy

# Apply exclusion constraints (not supported by Prisma)
psql $DATABASE_URL < db/ddl.sql
```

### 9.3 Scaling Strategy

**Vertical Scaling** (current approach):
- Single PostgreSQL instance
- Sufficient for 50k bookings/day
- Cost-effective and simple

**Horizontal Scaling** (future):
- Multiple API servers behind load balancer
- PostgreSQL read replicas for availability searches
- Redis cluster for distributed caching

---

## 10. Conclusion

This design prioritizes **correctness** and **reliability** over premature optimization. The multi-layered conflict detection ensures zero double-bookings even under high concurrency. The architecture supports the target load of 50,000 bookings/day with room to scale 10x without major changes.

**Key Strengths**:
- ✅ Bulletproof conflict detection (application + database)
- ✅ Proper timezone handling
- ✅ Multi-tenant isolation
- ✅ Comprehensive testing
- ✅ Clear separation of concerns

**Known Limitations**:
- PostgreSQL-specific (exclusion constraints)
- No precomputed availability (acceptable trade-off)
- Manual cache invalidation (simple but requires discipline)

**Next Steps**:
1. Load testing to validate 50k/day capacity
2. Add monitoring and alerting
3. Implement read replicas for availability searches
4. Consider availability precomputation if search latency becomes an issue
