/**
 * K6 Load Test - Appointment Booking
 * 
 * This test simulates the full booking flow:
 * 1. Search availability
 * 2. Create appointment
 * 3. Verify appointment
 * 4. Cancel appointment (cleanup)
 * 
 * Run: k6 run infra/k6/booking-load-test.js
 * 
 * Requirements:
 * - Backend running on http://localhost:3001
 * - Database seeded with test data
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Counter } from 'k6/metrics';
import { SharedArray } from 'k6/data';

// Custom metrics
const bookingSuccessRate = new Rate('booking_success_rate');
const bookingConflictRate = new Rate('booking_conflict_rate');
const bookingsCreated = new Counter('bookings_created');
const bookingsCancelled = new Counter('bookings_cancelled');

// Test users
const users = new SharedArray('users', function () {
  return [
    { email: 'loadtest1@example.com', password: 'Test123!@#', tenantId: 1 },
    { email: 'loadtest2@example.com', password: 'Test123!@#', tenantId: 1 },
    { email: 'loadtest3@example.com', password: 'Test123!@#', tenantId: 2 },
  ];
});

export const options = {
  stages: [
    { duration: '30s', target: 5 },   // Warm up
    { duration: '1m', target: 20 },   // Normal load
    { duration: '2m', target: 35 },   // Peak load (simulates ~100 bookings/min)
    { duration: '30s', target: 0 },   // Cool down
  ],
  thresholds: {
    // Booking should complete under 1 second
    'http_req_duration{name:create_appointment}': ['p(95)<1000'],

    // Success rate should be high (conflicts are expected)
    'booking_success_rate': ['rate>0.7'],

    // Less than 5% errors (excluding conflicts)
    'http_req_failed': ['rate<0.05'],
  },
};

const BASE_URL = 'http://localhost:3001/api';

// Test data
const DOCTORS = [1, 2, 3];
const PATIENTS = [1, 2, 3, 4, 5];
const SERVICES = [1, 2, 3];
const ROOMS = [1, 2, 3];

// Setup: Authenticate users and get tokens
export function setup() {
  console.log('Authenticating test users...');
  const tokens = [];

  for (const user of users) {
    // Try to register (might already exist)
    http.post(
      `${BASE_URL}/auth/register`,
      JSON.stringify({
        email: user.email,
        password: user.password,
        firstName: 'Load',
        lastName: 'Test',
        phone: '+1234567890',
      }),
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Id': user.tenantId.toString(),
        },
      }
    );

    // Login to get token
    const loginRes = http.post(
      `${BASE_URL}/auth/login`,
      JSON.stringify({
        email: user.email,
        password: user.password,
      }),
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Tenant-Id': user.tenantId.toString(),
        },
      }
    );

    if (loginRes.status === 200 || loginRes.status === 201) {
      try {
        const body = JSON.parse(loginRes.body);
        const token = body.data.accessToken || body.data.access_token;
        if (token) {
          tokens.push({
            token: token,
            tenantId: user.tenantId,
          });
          console.log(`✓ User ${user.email} authenticated`);
        }
      } catch (e) {
        console.error(`✗ Failed to parse login response for ${user.email}`);
      }
    }
  }

  console.log(`Setup complete. ${tokens.length} users authenticated.`);
  return { tokens };
}

export default function (data) {
  // Skip if no tokens available
  if (!data.tokens || data.tokens.length === 0) {
    console.error('No authentication tokens available');
    return;
  }

  // Randomly select a user
  const userAuth = data.tokens[Math.floor(Math.random() * data.tokens.length)];
  const serviceId = SERVICES[Math.floor(Math.random() * SERVICES.length)];

  // Step 1: Search for availability
  const from = new Date();
  from.setDate(from.getDate() + Math.floor(Math.random() * 7) + 1); // 1-7 days ahead
  from.setHours(0, 0, 0, 0);

  const to = new Date(from);
  to.setDate(to.getDate() + 3);
  to.setHours(23, 59, 59, 999);

  const availabilityUrl = `${BASE_URL}/availability?serviceId=${serviceId}&from=${from.toISOString()}&to=${to.toISOString()}&limit=5`;
  const availabilityRes = http.get(availabilityUrl, {
    headers: {
      'Authorization': `Bearer ${userAuth.token}`,
      'X-Tenant-Id': userAuth.tenantId.toString(),
    },
  });

  if (availabilityRes.status !== 200) {
    console.error('Failed to get availability');
    return;
  }

  let availableSlots;
  try {
    const body = JSON.parse(availabilityRes.body);
    availableSlots = body.data.availableSlots;
  } catch (e) {
    console.error('Failed to parse availability response');
    return;
  }

  if (!availableSlots || availableSlots.length === 0) {
    // No slots available, skip booking
    sleep(1);
    return;
  }

  // Step 2: Book a random available slot
  const slot = availableSlots[Math.floor(Math.random() * availableSlots.length)];
  const patientId = PATIENTS[Math.floor(Math.random() * PATIENTS.length)];

  const appointmentData = {
    doctorId: slot.doctorId,
    patientId: patientId,
    serviceId: serviceId,
    roomId: slot.roomId || ROOMS[Math.floor(Math.random() * ROOMS.length)],
    deviceIds: slot.deviceIds || [],
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    notes: `Load test booking - VU ${__VU} - Iter ${__ITER}`,
  };

  const createRes = http.post(
    `${BASE_URL}/appointments`,
    JSON.stringify(appointmentData),
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${userAuth.token}`,
        'X-Tenant-Id': userAuth.tenantId.toString(),
        'X-Idempotency-Key': `k6-${__VU}-${__ITER}-${Date.now()}`,
      },
      tags: { name: 'create_appointment' },
    }
  );

  const bookingSuccess = check(createRes, {
    'booking: status is 201 or 409': (r) => r.status === 201 || r.status === 409,
    'booking: response time < 1s': (r) => r.timings.duration < 1000,
  });

  if (createRes.status === 201) {
    bookingSuccessRate.add(true);
    bookingsCreated.add(1);

    // Step 3: Verify the appointment was created
    let appointmentId;
    try {
      const body = JSON.parse(createRes.body);
      appointmentId = body.data.id;
    } catch (e) {
      console.error('Failed to parse create response');
      return;
    }

    sleep(0.5);

    const getRes = http.get(`${BASE_URL}/appointments/${appointmentId}`, {
      headers: {
        'Authorization': `Bearer ${userAuth.token}`,
        'X-Tenant-Id': userAuth.tenantId.toString(),
      },
    });

    check(getRes, {
      'verify: status is 200': (r) => r.status === 200,
      'verify: appointment exists': (r) => {
        try {
          const body = JSON.parse(r.body);
          return body.data.id === appointmentId;
        } catch (e) {
          return false;
        }
      },
    });

    // Step 4: Cancel the appointment (cleanup)
    sleep(0.5);

    const deleteRes = http.del(`${BASE_URL}/appointments/${appointmentId}`, null, {
      headers: {
        'Authorization': `Bearer ${userAuth.token}`,
        'X-Tenant-Id': userAuth.tenantId.toString(),
      },
    });

    check(deleteRes, {
      'cancel: status is 204': (r) => r.status === 204,
    });

    if (deleteRes.status === 204) {
      bookingsCancelled.add(1);
    }

  } else if (createRes.status === 409) {
    // Conflict is expected in concurrent scenarios
    bookingConflictRate.add(true);
    bookingSuccessRate.add(false);
  } else {
    // Unexpected error
    bookingSuccessRate.add(false);
    console.error(`Unexpected status: ${createRes.status}`);
  }

  sleep(Math.random() * 2 + 1);
}

export function handleSummary(data) {
  console.log('\n=== Booking Load Test Summary ===\n');

  const httpReqDuration = data.metrics.http_req_duration;
  console.log('HTTP Request Duration:');
  console.log(`  avg: ${httpReqDuration.values.avg.toFixed(2)}ms`);
  console.log(`  p(95): ${httpReqDuration.values['p(95)'].toFixed(2)}ms`);
  console.log(`  p(99): ${httpReqDuration.values['p(99)'].toFixed(2)}ms`);

  if (data.metrics.bookings_created) {
    console.log(`\nBookings Created: ${data.metrics.bookings_created.values.count}`);
  }

  if (data.metrics.bookings_cancelled) {
    console.log(`Bookings Cancelled: ${data.metrics.bookings_cancelled.values.count}`);
  }

  if (data.metrics.booking_conflict_rate) {
    const conflictRate = data.metrics.booking_conflict_rate.values.rate * 100;
    console.log(`Conflict Rate: ${conflictRate.toFixed(2)}%`);
  }

  console.log('\n================================\n');

  return {
    'infra/k6/booking-results.json': JSON.stringify(data),
  };
}
