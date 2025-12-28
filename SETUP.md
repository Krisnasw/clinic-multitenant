# Setup Guide

Complete setup instructions for the Multi-Tenant Clinic Scheduling System.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Database Setup](#database-setup)
3. [Backend Setup](#backend-setup)
4. [Frontend Setup](#frontend-setup)
5. [Verification](#verification)
6. [Common Issues](#common-issues)

## Prerequisites

### Required Software

1. **Bun** (recommended) or Node.js >= 18
   ```bash
   # Install Bun (macOS/Linux)
   curl -fsSL https://bun.sh/install | bash
   
   # Or use Node.js
   # Download from https://nodejs.org/
   ```

2. **PostgreSQL** >= 14
   ```bash
   # macOS (Homebrew)
   brew install postgresql@16
   brew services start postgresql@16
   
   # Ubuntu/Debian
   sudo apt-get install postgresql-16 postgresql-contrib-16
   sudo systemctl start postgresql
   
   # Or use Docker (see below)
   ```

3. **Docker** & Docker Compose (optional, for database)
   ```bash
   # macOS
   brew install --cask docker
   
   # Ubuntu/Debian
   sudo apt-get install docker.io docker-compose
   ```

### Verify Installation

```bash
# Check Bun
bun --version  # Should be >= 1.0

# Check PostgreSQL
psql --version  # Should be >= 14

# Check Docker
docker --version
docker-compose --version
```

## Database Setup

### Option 1: Docker Compose (Recommended)

This is the easiest way to get started. The database will be automatically configured with the schema and seed data.

```bash
# From project root
docker-compose up -d

# Verify it's running
docker-compose ps

# Check logs
docker-compose logs postgres

# Connect to database
docker exec -it clinic_scheduling_db psql -U postgres -d clinic_scheduling
```

The database will be available at:
- **Host**: localhost
- **Port**: 5432
- **Database**: clinic_scheduling
- **Username**: postgres
- **Password**: postgres

### Option 2: Local PostgreSQL

If you have PostgreSQL installed locally:

```bash
# Create database
createdb clinic_scheduling

# Or using psql
psql -U postgres
CREATE DATABASE clinic_scheduling;
\q

# Run DDL (schema)
psql -U postgres -d clinic_scheduling -f apps/backend/db/ddl.sql

# Run seed data
psql -U postgres -d clinic_scheduling -f apps/backend/db/seed.sql

# Verify tables were created
psql -U postgres -d clinic_scheduling -c "\dt"
```

### Option 3: Remote PostgreSQL

If using a remote PostgreSQL instance (e.g., AWS RDS, Heroku):

```bash
# Set connection string
export DATABASE_URL="postgresql://username:password@host:5432/database"

# Run DDL
psql $DATABASE_URL -f apps/backend/db/ddl.sql

# Run seed data
psql $DATABASE_URL -f apps/backend/db/seed.sql
```

### Verify Database Setup

```bash
# Connect to database
psql -U postgres -d clinic_scheduling

# Check tables
\dt

# Should see:
# - tenants
# - doctors
# - patients
# - rooms
# - devices
# - services
# - appointments
# - working_hours
# - breaks
# - appointment_devices
# - appointment_device_conflicts
# - service_doctors
# - service_devices

# Check sample data
SELECT COUNT(*) FROM tenants;      -- Should be 2
SELECT COUNT(*) FROM doctors;      -- Should be 6
SELECT COUNT(*) FROM appointments; -- Should be 11

# Exit
\q
```

## Backend Setup

### 1. Install Dependencies

```bash
cd apps/backend
bun install

# Or with npm
npm install
```

### 2. Configure Environment

```bash
# Copy example env file
cp .env.example .env

# Edit .env file
nano .env  # or use your preferred editor
```

**For Docker Compose setup**, the defaults work:
```env
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_DATABASE=clinic_scheduling
DB_LOGGING=false
DB_SSL=false

PORT=3001
HOST=0.0.0.0
CORS_ORIGIN=http://localhost:5173
```

**For remote database**, update accordingly:
```env
DB_HOST=your-db-host.com
DB_PORT=5432
DB_USERNAME=your-username
DB_PASSWORD=your-password
DB_DATABASE=clinic_scheduling
DB_SSL=true
```

### 3. Start Development Server

```bash
# Development mode (with hot reload)
bun run start:dev

# Or with npm
npm run start:dev
```

You should see:
```
✓ Application is running on: http://0.0.0.0:3001
✓ Swagger documentation: http://0.0.0.0:3001/docs
```

### 4. Verify Backend

Open your browser:
- **API Health**: http://localhost:3001
- **Swagger Docs**: http://localhost:3001/docs

Or use curl:
```bash
# Health check
curl http://localhost:3001

# Get availability
curl -X GET "http://localhost:3001/api/availability?service_id=1&from=2025-12-29T08:00:00%2B01:00&to=2026-01-05T18:00:00%2B01:00" \
  -H "X-Tenant-Id: 1"
```

## Frontend Setup

### 1. Navigate to Frontend Directory

```bash
cd apps/frontend
```

### 2. Install Dependencies

```bash
bun install

# Or with npm
npm install
```

### 3. Configure Environment

```bash
# Copy example env file
cp .env.example .env

# Edit if needed (defaults should work)
nano .env
```

Default configuration:
```env
VITE_API_URL=http://localhost:3001
VITE_TENANT_ID=1
```

### 4. Start Development Server

```bash
bun run dev

# Or with npm
npm run dev
```

The frontend will be available at: http://localhost:5173

## Verification

### 1. Test API Endpoints

Using the provided HTTP file (`apps/backend/test-api.http`):

1. Open in VS Code with REST Client extension
2. Click "Send Request" on each endpoint
3. Verify responses

Or use curl:

```bash
# Get availability
curl -X GET "http://localhost:3001/api/availability?service_id=1&from=2025-12-29T08:00:00%2B01:00&to=2026-01-05T18:00:00%2B01:00" \
  -H "X-Tenant-Id: 1"

# Expected: 200 OK with available slots

# Create appointment
curl -X POST "http://localhost:3001/api/appointments" \
  -H "X-Tenant-Id: 1" \
  -H "Content-Type: application/json" \
  -d '{
    "doctor_id": 1,
    "patient_id": 1,
    "service_id": 1,
    "room_id": 1,
    "starts_at": "2026-01-05T14:00:00+01:00"
  }'

# Expected: 201 Created with appointment details

# Get doctor schedule
curl -X GET "http://localhost:3001/api/doctors/1/schedule?from=2025-12-29T00:00:00%2B01:00&to=2026-01-05T23:59:59%2B01:00" \
  -H "X-Tenant-Id: 1"

# Expected: 200 OK with list of appointments
```

### 2. Test Conflict Detection

```bash
# Try to create conflicting appointment
curl -X POST "http://localhost:3001/api/appointments" \
  -H "X-Tenant-Id: 1" \
  -H "Content-Type: application/json" \
  -d '{
    "doctor_id": 1,
    "patient_id": 2,
    "service_id": 1,
    "room_id": 1,
    "starts_at": "2025-12-29T09:00:00+01:00"
  }'

# Expected: 409 Conflict with details about conflicting appointment
```

### 3. Test Multi-Tenant Isolation

```bash
# Try to access Tenant 2's data with Tenant 1's ID
curl -X GET "http://localhost:3001/api/doctors/5/schedule?from=2025-12-29T00:00:00%2B01:00&to=2026-01-05T23:59:59%2B01:00" \
  -H "X-Tenant-Id: 1"

# Expected: Empty array (doctor 5 belongs to tenant 2)

# Access with correct tenant ID
curl -X GET "http://localhost:3001/api/doctors/5/schedule?from=2025-12-29T00:00:00%2B01:00&to=2026-01-05T23:59:59%2B01:00" \
  -H "X-Tenant-Id: 2"

# Expected: 200 OK with appointments
```

### 4. Test Frontend

1. Open http://localhost:5173
2. Select a doctor from dropdown
3. View calendar with existing appointments
4. Click "New Booking" button
5. Select service and see available slots
6. Confirm booking
7. Verify appointment appears in calendar

## Common Issues

### Issue: Database Connection Failed

**Error**: `ECONNREFUSED` or `Connection refused`

**Solutions**:
```bash
# Check if PostgreSQL is running
docker-compose ps  # For Docker
brew services list  # For Homebrew

# Restart PostgreSQL
docker-compose restart postgres  # For Docker
brew services restart postgresql@16  # For Homebrew

# Check connection
psql -U postgres -d clinic_scheduling -c "SELECT 1"
```

### Issue: Port Already in Use

**Error**: `Port 3001 is already in use`

**Solutions**:
```bash
# Find process using port
lsof -i :3001

# Kill process
kill -9 <PID>

# Or use different port
export PORT=3002
bun run start:dev
```

### Issue: btree_gist Extension Not Found

**Error**: `extension "btree_gist" does not exist`

**Solutions**:
```bash
# Connect to database
psql -U postgres -d clinic_scheduling

# Create extension
CREATE EXTENSION IF NOT EXISTS btree_gist;

# Verify
\dx

# Exit
\q
```

### Issue: Exclusion Constraint Violation

**Error**: `conflicting key value violates exclusion constraint`

**This is expected behavior!** It means the conflict detection is working.

The API should return 409 Conflict with details:
```json
{
  "message": "Doctor is already booked...",
  "conflictType": "doctor",
  "conflictingAppointmentId": 123
}
```

### Issue: TypeORM Synchronize Warning

**Warning**: `synchronize: true should not be used in production`

**This is intentional.** We use `synchronize: false` and manage schema with SQL migrations.

### Issue: CORS Error in Frontend

**Error**: `Access to fetch at 'http://localhost:3001' from origin 'http://localhost:5173' has been blocked by CORS policy`

**Solutions**:
```bash
# Check backend .env
CORS_ORIGIN=http://localhost:5173

# Restart backend
bun run start:dev
```

### Issue: Seed Data Not Loading

**Problem**: Database is empty after running seed script

**Solutions**:
```bash
# Check if DDL ran first
psql -U postgres -d clinic_scheduling -c "\dt"

# If no tables, run DDL first
psql -U postgres -d clinic_scheduling -f apps/backend/db/ddl.sql

# Then run seed
psql -U postgres -d clinic_scheduling -f apps/backend/db/seed.sql

# Verify
psql -U postgres -d clinic_scheduling -c "SELECT COUNT(*) FROM appointments"
```

## Development Workflow

### Daily Development

```bash
# Terminal 1: Database
docker-compose up

# Terminal 2: Backend
cd apps/backend
bun run start:dev

# Terminal 3: Frontend
cd apps/frontend
bun run dev
```

### Running Tests

```bash
# Backend unit tests
cd apps/backend
bun test

# Backend integration tests
bun test:e2e

# Frontend tests
cd apps/frontend
bun test
```

### Database Management

```bash
# View logs
docker-compose logs -f postgres

# Backup database
docker exec clinic_scheduling_db pg_dump -U postgres clinic_scheduling > backup.sql

# Restore database
docker exec -i clinic_scheduling_db psql -U postgres clinic_scheduling < backup.sql

# Reset database
docker-compose down -v
docker-compose up -d
```

### Code Quality

```bash
# Lint backend
cd apps/backend
bun run lint

# Format backend
bun run format

# Type check
bun run build
```

## Production Deployment

### 1. Build Backend

```bash
cd apps/backend
bun run build
```

### 2. Build Frontend

```bash
cd apps/frontend
bun run build
```

### 3. Set Production Environment Variables

```bash
# Backend
export DB_HOST=production-db-host
export DB_SSL=true
export PORT=3001

# Frontend
export VITE_API_URL=https://api.yourdomain.com
```

### 4. Start Production Server

```bash
# Backend
cd apps/backend
bun run start:prod

# Frontend (serve static files with nginx/caddy)
cd apps/frontend/dist
# Serve with your web server
```

## Next Steps

1. ✅ Verify all endpoints work
2. ✅ Test conflict detection
3. ✅ Test multi-tenant isolation
4. ✅ Review Swagger documentation
5. ✅ Explore the codebase
6. ✅ Read DESIGN.md for architecture details
7. ✅ Read db/RATIONALE.md for database design

## Getting Help

- **Documentation**: See README.md and DESIGN.md
- **API Docs**: http://localhost:3001/docs
- **Database Schema**: apps/backend/db/RATIONALE.md
- **Issues**: Open a GitHub issue

## Useful Commands

```bash
# Database
docker-compose up -d              # Start database
docker-compose down               # Stop database
docker-compose down -v            # Stop and remove volumes
docker-compose logs -f postgres   # View logs
psql -U postgres -d clinic_scheduling  # Connect to database

# Backend
bun run start:dev                 # Start dev server
bun run build                     # Build for production
bun run start:prod                # Start production server
bun test                          # Run tests
bun run lint                      # Lint code

# Frontend
bun run dev                       # Start dev server
bun run build                     # Build for production
bun run preview                   # Preview production build
bun test                          # Run tests
```

---

**Congratulations!** Your Multi-Tenant Clinic Scheduling System is now set up and running. 🎉
