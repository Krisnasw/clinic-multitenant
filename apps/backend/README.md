# Multi-Tenant Clinic Scheduling Backend

NestJS backend service for managing appointments, availability, and schedules in a multi-tenant clinic system.

## Features

- **Multi-tenant isolation** with Row Level Security (RLS)
- **Conflict detection** using PostgreSQL exclusion constraints
- **Availability search** with optimized algorithm (O(n × log(a) × d))
- **Concurrent booking safety** via database-level constraints
- **Idempotency support** with X-Idempotency-Key header (24h TTL)
- **Resilience patterns** (Circuit Breaker, Retry, Timeout, Bulkhead)
- **RESTful API** with OpenAPI/Swagger documentation
- **Timezone support** (Europe/Berlin)

## Tech Stack

- **Framework**: NestJS with Fastify
- **Database**: PostgreSQL 16 with btree_gist extension
- **ORM**: Prisma
- **Cache**: Redis (for idempotency and caching)
- **Validation**: class-validator, class-transformer
- **Resilience**: nestjs-resilience (Circuit Breaker, Retry, Timeout, Bulkhead)
- **Documentation**: Swagger/OpenAPI
- **Runtime**: Bun (Node.js compatible)

## Prerequisites

- Bun >= 1.0
- PostgreSQL >= 14 (with btree_gist extension)
- Redis >= 6.0 (for idempotency and caching)
- Docker & Docker Compose (optional, for local database)

## Quick Start

### 1. Start PostgreSQL Database

Using Docker Compose (recommended):

```bash
# From project root
docker-compose up -d
```

This will:
- Start PostgreSQL on port 5432
- Automatically run DDL and seed scripts
- Create database with sample data

Or use your own PostgreSQL instance and run:

```bash
psql -U postgres -d clinic_scheduling -f apps/backend/db/ddl.sql
psql -U postgres -d clinic_scheduling -f apps/backend/db/seed.sql
```

### 2. Install Dependencies

```bash
cd apps/backend
bun install
```

### 3. Configure Environment

```bash
cp .env.example .env
# Edit .env with your database credentials
```

### 4. Generate Prisma Client

```bash
bun run prisma:generate
```

### 5. Start Development Server

```bash
bun run start:dev
```

The API will be available at:
- **API**: http://localhost:3001
- **Swagger Docs**: http://localhost:3001/docs

## API Endpoints

### Appointments

- `POST /api/appointments` - Create appointment
- `DELETE /api/appointments/:id` - Cancel appointment

### Availability

- `GET /api/availability` - Search available slots

### Doctors

- `GET /api/doctors/:id/schedule` - Get doctor schedule

## Testing the API

### Using the HTTP file

Open `test-api.http` in VS Code with REST Client extension or use any HTTP client.

### Using cURL

```bash
# Get availability
curl -X GET "http://localhost:3001/api/availability?service_id=1&from=2025-12-29T08:00:00%2B01:00&to=2026-01-05T18:00:00%2B01:00" \
  -H "X-Tenant-Id: 1"

# Create appointment
curl -X POST "http://localhost:3001/api/appointments" \
  -H "X-Tenant-Id: 1" \
  -H "Content-Type: application/json" \
  -d '{
    "doctor_id": 1,
    "patient_id": 1,
    "service_id": 1,
    "room_id": 1,
    "device_ids": [],
    "starts_at": "2026-01-05T14:00:00+01:00",
    "notes": "Test appointment"
  }'

# Get doctor schedule
curl -X GET "http://localhost:3001/api/doctors/1/schedule?from=2025-12-29T00:00:00%2B01:00&to=2026-01-05T23:59:59%2B01:00" \
  -H "X-Tenant-Id: 1"

# Cancel appointment
curl -X DELETE "http://localhost:3001/api/appointments/1" \
  -H "X-Tenant-Id: 1"
```

## Database Schema

See `db/ddl.sql` for complete schema and `db/RATIONALE.md` for design decisions.

### Key Tables

- `tenants` - Clinic organizations
- `doctors`, `patients`, `rooms`, `devices` - Resources
- `services` - Appointment types with durations and buffers
- `appointments` - Scheduled appointments
- `working_hours` - Doctor availability by weekday
- `breaks` - Scheduled breaks for resources

### Conflict Prevention

The system uses PostgreSQL exclusion constraints to prevent double bookings:

```sql
-- Doctor conflicts
ALTER TABLE appointments ADD CONSTRAINT excl_doctor_time_overlap 
    EXCLUDE USING gist (
        doctor_id WITH =,
        tstzrange(starts_at, ends_at) WITH &&
    ) WHERE (status != 'cancelled');

-- Room conflicts
ALTER TABLE appointments ADD CONSTRAINT excl_room_time_overlap 
    EXCLUDE USING gist (
        room_id WITH =,
        tstzrange(starts_at, ends_at) WITH &&
    ) WHERE (status != 'cancelled');
```

## Architecture

### Conflict Detection

The `ConflictDetectionService` checks for:
1. Doctor availability (no overlapping appointments)
2. Room availability (no overlapping appointments)
3. Device availability (no overlapping appointments)
4. Break conflicts (doctor/room/device breaks)
5. Working hours validation

### Availability Search

The `AvailabilityService` implements an optimized algorithm:
1. Get eligible doctors for the service
2. For each doctor, get working hours by weekday
3. Fetch existing appointments (indexed query)
4. Find gaps in the schedule
5. Validate each gap for conflicts
6. Return first 3 available slots

**Complexity**: O(n × log(a) × d)
- n = number of doctors
- a = appointments per doctor per day (~10-20)
- d = number of days in search range

**Performance**: <300ms for 1-7 day window (warm cache)

### Multi-Tenant Isolation

Three layers of security:
1. **Application Layer**: `TenantGuard` validates `X-Tenant-Id` header
2. **Query Layer**: All queries filtered by `tenant_id`
3. **Database Layer**: Row Level Security (RLS) policies

## Testing

### Unit Tests

```bash
bun test
```

### Integration Tests

```bash
bun test:e2e
```

### Manual Testing

1. Start the server
2. Open http://localhost:3001/docs
3. Use Swagger UI to test endpoints
4. Or use `test-api.http` file

## Performance Considerations

### Indexes

Critical indexes for 50k bookings/day:
- `idx_appointments_tenant_doctor_time` - Doctor conflict detection
- `idx_appointments_tenant_room_time` - Room conflict detection
- `idx_appointments_doctor_date` - Calendar view queries
- `idx_working_hours_doctor_weekday` - Working hours lookup

### Partitioning

For production scale, consider partitioning `appointments` by month:
- Faster queries (partition pruning)
- Easier archival (drop old partitions)
- Better vacuum performance

See `db/RATIONALE.md` for partitioning strategy.

### Caching

Recommended caching strategy:
- **Working hours**: Redis cache (rarely changes)
- **Breaks**: Redis cache with TTL
- **Availability**: Short TTL cache (1-5 minutes)

## Deployment

### Environment Variables

```bash
DB_HOST=your-db-host
DB_PORT=5432
DB_USERNAME=your-username
DB_PASSWORD=your-password
DB_DATABASE=clinic_scheduling
DB_SSL=true
PORT=3001
CORS_ORIGIN=https://your-frontend.com
```

### Production Build

```bash
bun run build
bun run start:prod
```

### Docker

```dockerfile
FROM oven/bun:1
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --production
COPY . .
RUN bun run build
CMD ["bun", "run", "start:prod"]
```

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL is running
docker-compose ps

# Check logs
docker-compose logs postgres

# Restart database
docker-compose restart postgres
```

### Exclusion Constraint Errors

If you see "conflicting key value violates exclusion constraint":
- This is expected behavior for double bookings
- The API returns 409 Conflict with details
- Check the `conflictingAppointmentId` in the response

### Performance Issues

```sql
-- Check index usage
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;

-- Analyze query performance
EXPLAIN ANALYZE
SELECT * FROM appointments
WHERE tenant_id = 1 AND doctor_id = 1
AND starts_at >= '2025-12-29' AND starts_at < '2026-01-05';
```

## Idempotency

The API supports idempotency for appointment creation using the `X-Idempotency-Key` header:

```http
POST /api/appointments
X-Tenant-Id: 1
X-Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000
Content-Type: application/json
```

**Features:**
- Prevents duplicate appointments from network retries
- Keys are valid for 24 hours
- Scoped per tenant
- Supports UUID or alphanumeric strings (16-128 chars)

**Example:**
```bash
# First request - creates appointment
curl -X POST "http://localhost:3001/api/appointments" \
  -H "X-Tenant-Id: 1" \
  -H "X-Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -H "Content-Type: application/json" \
  -d '{"doctor_id": 1, "patient_id": 1, ...}'

# Duplicate request - returns cached response (no new appointment)
curl -X POST "http://localhost:3001/api/appointments" \
  -H "X-Tenant-Id: 1" \
  -H "X-Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -H "Content-Type: application/json" \
  -d '{"doctor_id": 1, "patient_id": 1, ...}'
```

## Resilience Patterns

The backend implements comprehensive resilience patterns using `nestjs-resilience`:

**Patterns:**
- **Circuit Breaker**: Prevents cascading failures
- **Retry**: Automatic retry with exponential backoff
- **Timeout**: Prevents hanging operations
- **Bulkhead**: Limits concurrent executions
- **Fallback**: Graceful degradation

**Applied to:**
- ✅ **AppointmentApplicationService** - All CRUD operations
- ✅ **AvailabilityService** - Slot search with fallback
- ✅ **ConflictDetectionService** - Conflict checking

**Usage:**
```typescript
import { Resilient, ResilientDatabase, ResilientExternalApi } from '@/common/decorators';

// Comprehensive protection
@Resilient()
async criticalOperation() { }

// Optimized for database
@ResilientDatabase()
async queryDatabase() { }

// Optimized for external APIs
@ResilientExternalApi()
async callThirdParty() { }
```

## License

MIT
