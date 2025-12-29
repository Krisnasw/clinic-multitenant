# Setup Guide

Complete setup instructions for the Multi-Tenant Clinic Scheduling System.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Database Setup](#database-setup)
3. [Backend Setup](#backend-setup)
4. [Verification](#verification)
5. [Common Issues](#common-issues)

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
# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/clinic_scheduling
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_DATABASE=clinic_scheduling
DB_LOGGING=false
DB_SSL=false

# Server
PORT=3001
HOST=0.0.0.0
CORS_ORIGIN=http://localhost:5173

# Swagger
SWAGGER_ENABLED=true
SWAGGER_PATH=docs
```

**For remote database**, update accordingly:

```env
DATABASE_URL=postgresql://user:password@host:5432/clinic_scheduling
DB_HOST=your-db-host.com
DB_PORT=5432
DB_USERNAME=your-username
DB_PASSWORD=your-password
DB_DATABASE=clinic_scheduling
DB_SSL=true
```

### 3. Generate Prisma Client

```bash
# Generate Prisma client from schema
bunx prisma generate

# Or with npm
npx prisma generate
```

### 4. Start Development Server

```bash
# Development mode (with hot reload)
bun run start:dev

# Or with npm
npm run start:dev
```

You should see output indicating:

```
Application is running on: http://0.0.0.0:3001
Swagger documentation: http://0.0.0.0:3001/docs
```

### 5. Verify Backend

Open your browser:

- **API Health**: http://localhost:3001
- **Swagger Docs**: http://localhost:3001/docs

Or use curl:

```bash
# Health check
curl http://localhost:3001

# Create a doctor
curl -X POST "http://localhost:3001/doctors" \
  -H "X-Tenant-Id: 1" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "email": "john.doe@clinic.com",
    "specialization": "Cardiology"
  }'

# Get all doctors
curl -X GET "http://localhost:3001/doctors" \
  -H "X-Tenant-Id: 1"
```

## Verification

### 1. Test API Endpoints

Using curl:

```bash
# Create a patient
curl -X POST "http://localhost:3001/patients" \
  -H "X-Tenant-Id: 1" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Jane",
    "lastName": "Smith",
    "email": "jane.smith@example.com",
    "phone": "+1234567890"
  }'

# Expected: 201 Created with patient details

# Create an appointment
curl -X POST "http://localhost:3001/appointments" \
  -H "X-Tenant-Id: 1" \
  -H "Content-Type: application/json" \
  -d '{
    "doctorId": 1,
    "patientId": 1,
    "serviceId": 1,
    "roomId": 1,
    "deviceIds": [1],
    "startsAt": "2026-01-05T14:00:00+01:00",
    "endsAt": "2026-01-05T15:00:00+01:00"
  }'

# Expected: 201 Created with appointment details

# Get appointments
curl -X GET "http://localhost:3001/appointments?doctorId=1&from=2026-01-01T00:00:00Z&to=2026-01-31T23:59:59Z" \
  -H "X-Tenant-Id: 1"

# Expected: 200 OK with list of appointments
```

### 2. Test Conflict Detection

```bash
# Try to create conflicting appointment
curl -X POST "http://localhost:3001/appointments" \
  -H "X-Tenant-Id: 1" \
  -H "Content-Type: application/json" \
  -d '{
    "doctorId": 1,
    "patientId": 2,
    "serviceId": 1,
    "roomId": 1,
    "deviceIds": [1],
    "startsAt": "2026-01-05T14:00:00+01:00",
    "endsAt": "2026-01-05T15:00:00+01:00"
  }'

# Expected: 400 Bad Request with conflict details
```

### 3. Test Multi-Tenant Isolation

```bash
# Try to access Tenant 2's data with Tenant 1's ID
curl -X GET "http://localhost:3001/doctors" \
  -H "X-Tenant-Id: 2"

# Expected: Different set of doctors

# Try to access without tenant ID
curl -X GET "http://localhost:3001/doctors"

# Expected: 500 Error (X-Tenant-Id header is required)
```

### 4. Test Request ID Tracking

```bash
# Make a request and check logs
curl -X GET "http://localhost:3001/doctors" \
  -H "X-Tenant-Id: 1" \
  -H "X-Request-Id: my-custom-id-123"

# Check backend logs - should see "my-custom-id-123" in log output
```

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

### Issue: Prisma Client Not Generated

**Error**: `Cannot find module '@prisma/client'`

**Solutions**:

```bash
# Generate Prisma client
cd apps/backend
bunx prisma generate

# Verify
ls node_modules/@prisma/client

# Restart dev server
bun run start:dev
```

### Issue: Exclusion Constraint Violation

**Error**: `conflicting key value violates exclusion constraint`

**This is expected behavior!** It means the conflict detection is working.

The API should return 400 Bad Request with details:

```json
{
  "message": "Scheduling conflict detected",
  "conflictType": "doctor"
}
```

### Issue: CORS Error

**Error**: `Access to fetch has been blocked by CORS policy`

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
```

### Running Tests

```bash
# Backend unit tests
cd apps/backend
bun test

# Backend integration tests
bun test:e2e
```

### Database Management

```bash
# View Prisma Studio (database GUI)
bunx prisma studio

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
bunx prisma generate
bun run build
```

### 2. Set Production Environment Variables

```bash
# Backend
export DATABASE_URL=postgresql://user:password@production-host:5432/clinic_scheduling
export DB_SSL=true
export PORT=3001
export NODE_ENV=production
```

### 3. Run Migrations

```bash
# Deploy migrations to production
bunx prisma migrate deploy
```

### 4. Start Production Server

```bash
# Backend
cd apps/backend
bun run start:prod
```

## Next Steps

After completing the setup, you should:

1. Verify all API endpoints are working correctly
2. Test the conflict detection mechanism
3. Confirm multi-tenant isolation is functioning
4. Review the Swagger documentation
5. Explore the codebase structure
6. Read DESIGN.md for detailed architecture information
7. Study db/RATIONALE.md to understand database design decisions

## Getting Help

If you encounter issues or need clarification:

- Review the main documentation in README.md and DESIGN.md
- Check the API documentation at http://localhost:3001/docs
- Consult the database schema rationale in apps/backend/db/RATIONALE.md
- Refer to Prisma documentation at https://www.prisma.io/docs
- Open a GitHub issue for bugs or feature requests

## Useful Commands

```bash
# Database
docker-compose up -d              # Start database
docker-compose down               # Stop database
docker-compose down -v            # Stop and remove volumes
docker-compose logs -f postgres   # View logs
psql -U postgres -d clinic_scheduling  # Connect to database

# Prisma
bunx prisma studio                # Open database GUI
bunx prisma generate              # Generate Prisma client
bunx prisma migrate dev           # Create and apply migration
bunx prisma migrate deploy        # Deploy migrations to production
bunx prisma db seed               # Run seed script

# Backend
bun run start:dev                 # Start dev server
bun run build                     # Build for production
bun run start:prod                # Start production server
bun test                          # Run tests
bun run lint                      # Lint code
```

---

Your Multi-Tenant Clinic Scheduling System is now set up and running successfully.
