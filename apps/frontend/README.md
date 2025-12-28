# Clinic Appointment Booking - Frontend

React/Next.js frontend for the multi-tenant clinic scheduling system.

## Tech Stack

- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS 4
- React Query (TanStack Query)
- shadcn/ui components
- Axios for API calls
- Sonner for toast notifications

## Setup

1. Install dependencies:
```bash
bun install
```

2. Create `.env.local` file (already created):
```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

3. Make sure backend is running on port 3001

4. Start development server:
```bash
bun run dev
```

5. Open http://localhost:3000

## Features

- **Availability Search**: Search for available appointment slots by service, doctor, date range
- **Doctor Schedule View**: See a doctor's daily schedule with booked appointments
- **Appointment Booking**: Book appointments with conflict detection
- **Real-time Updates**: React Query automatically refreshes data after bookings
- **Error Handling**: User-friendly error messages for conflicts and validation errors

## Components

- `components/booking-form.tsx` - Main booking interface with availability search
- `components/doctor-schedule.tsx` - Daily schedule view for selected doctor
- `components/ui/*` - shadcn/ui base components (button, card, select, etc.)
- `lib/api.ts` - API client with TypeScript types

## API Integration

The frontend communicates with the backend API at `http://localhost:3001/api`:

- `GET /availability` - Search available slots
- `GET /appointments` - Get appointments (for schedule view)
- `POST /appointments` - Create new appointment
- `GET /doctors` - List doctors
- `GET /services` - List services
- `GET /rooms` - List rooms

All requests include `X-Tenant-Id` header for multi-tenant isolation.

## Development

```bash
# Development server
bun run dev

# Build for production
bun run build

# Start production server
bun run start

# Lint
bun run lint
```
