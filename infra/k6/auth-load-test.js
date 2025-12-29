/**
 * K6 Load Test with Authentication
 * 
 * This test handles JWT authentication before running load tests
 * 
 * Run: k6 run infra/k6/auth-load-test.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';

const BASE_URL = 'http://localhost:3001/api';

// Test users - will be created during setup
const users = new SharedArray('users', function () {
  return [
    { email: 'loadtest1@example.com', password: 'Test123!@#', tenantId: 1 },
    { email: 'loadtest2@example.com', password: 'Test123!@#', tenantId: 1 },
    { email: 'loadtest3@example.com', password: 'Test123!@#', tenantId: 1 },
    { email: 'loadtest4@example.com', password: 'Test123!@#', tenantId: 2 },
    { email: 'loadtest5@example.com', password: 'Test123!@#', tenantId: 2 },
  ];
});

export const options = {
  stages: [
    { duration: '30s', target: 5 },
    { duration: '1m', target: 10 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    'http_req_duration': ['p(95)<500'],
    'http_req_failed': ['rate<0.05'],
  },
};

// Setup: Register test users
export function setup() {
  console.log('Setting up test users...');
  const tokens = [];

  for (const user of users) {
    // Try to register (might already exist)
    const registerRes = http.post(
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
        // Try both camelCase and snake_case
        const token = body.data.accessToken || body.data.access_token;
        if (token) {
          tokens.push({
            token: token,
            tenantId: user.tenantId,
          });
          console.log(`✓ User ${user.email} authenticated`);
        } else {
          console.error(`✗ No token in response for ${user.email}`);
        }
      } catch (e) {
        console.error(`✗ Failed to parse login response for ${user.email}`);
      }
    } else {
      console.error(`✗ Login failed for ${user.email}: ${loginRes.status}`);
    }
  }

  console.log(`Setup complete. ${tokens.length} users authenticated.`);
  return { tokens };
}

export default function (data) {
  if (!data.tokens || data.tokens.length === 0) {
    console.error('No authenticated users available');
    return;
  }

  // Pick a random user
  const user = data.tokens[Math.floor(Math.random() * data.tokens.length)];

  // Test 1: Get doctors
  const doctorsRes = http.get(`${BASE_URL}/doctors`, {
    headers: {
      'Authorization': `Bearer ${user.token}`,
      'X-Tenant-Id': user.tenantId.toString(),
    },
  });

  check(doctorsRes, {
    'doctors: status is 200': (r) => r.status === 200,
    'doctors: has data': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.data && Array.isArray(body.data);
      } catch (e) {
        return false;
      }
    },
  });

  // Test 2: Search availability
  const from = new Date();
  from.setDate(from.getDate() + 1);
  from.setHours(0, 0, 0, 0);

  const to = new Date(from);
  to.setDate(to.getDate() + 7);

  const availabilityUrl = `${BASE_URL}/availability?serviceId=1&from=${from.toISOString()}&to=${to.toISOString()}&limit=3`;
  const availabilityRes = http.get(availabilityUrl, {
    headers: {
      'Authorization': `Bearer ${user.token}`,
      'X-Tenant-Id': user.tenantId.toString(),
    },
  });

  check(availabilityRes, {
    'availability: status is 200': (r) => r.status === 200,
    'availability: response time < 300ms': (r) => r.timings.duration < 300,
  });

  sleep(1);
}

export function teardown(data) {
  console.log('\nTest complete!');
}

export function handleSummary(data) {
  console.log('\n=== Load Test with Auth Summary ===\n');

  const httpReqDuration = data.metrics.http_req_duration;
  if (httpReqDuration && httpReqDuration.values) {
    console.log('HTTP Request Duration:');
    console.log(`  avg: ${(httpReqDuration.values.avg || 0).toFixed(2)}ms`);
    console.log(`  p(95): ${(httpReqDuration.values['p(95)'] || 0).toFixed(2)}ms`);
  }

  const httpReqFailed = data.metrics.http_req_failed;
  if (httpReqFailed && httpReqFailed.values) {
    const successRate = (1 - (httpReqFailed.values.rate || 1)) * 100;
    console.log(`\nSuccess Rate: ${successRate.toFixed(2)}%`);
  }

  const checks = data.metrics.checks;
  if (checks && checks.values) {
    const checkRate = checks.values.rate * 100;
    console.log(`Checks Passed: ${checkRate.toFixed(2)}%`);
  }

  console.log('\n===================================\n');

  return {};
}
