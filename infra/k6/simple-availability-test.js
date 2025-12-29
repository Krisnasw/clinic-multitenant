/**
 * Simple K6 Load Test - Availability Search with Authentication
 * 
 * This is a simplified version that's easier to debug.
 * Run: k6 run infra/k6/simple-availability-test.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = 'http://localhost:3001/api';

// Test user credentials
const TEST_USER = {
  email: 'simpletest@example.com',
  password: 'Test123!@#',
  tenantId: 1,
};

export const options = {
  stages: [
    { duration: '30s', target: 5 },   // Warm up
    { duration: '1m', target: 10 },   // Normal load
    { duration: '30s', target: 0 },   // Cool down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<300'],
    'http_req_failed': ['rate<0.01'],
  },
};

// Setup: Register and login to get token
export function setup() {
  console.log('Setting up authentication...');
  
  // Try to register (might already exist)
  const registerRes = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({
      email: TEST_USER.email,
      password: TEST_USER.password,
      firstName: 'Simple',
      lastName: 'Test',
      phone: '+1234567890',
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        'X-Tenant-Id': TEST_USER.tenantId.toString(),
      },
    }
  );
  
  console.log(`Register response: ${registerRes.status}`);
  
  // Login to get token
  const loginRes = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({
      email: TEST_USER.email,
      password: TEST_USER.password,
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        'X-Tenant-Id': TEST_USER.tenantId.toString(),
      },
    }
  );
  
  // Accept both 200 and 201 as success
  if (loginRes.status !== 200 && loginRes.status !== 201) {
    console.error(`Login failed: ${loginRes.status}`);
    console.error(`Response: ${loginRes.body}`);
    throw new Error('Authentication failed');
  }
  
  try {
    const body = JSON.parse(loginRes.body);
    // Try both camelCase and snake_case
    const token = body.data.accessToken || body.data.access_token;
    if (!token) {
      console.error('No token in response:', loginRes.body);
      throw new Error('No token found');
    }
    console.log('✓ Authentication successful');
    return { token, tenantId: TEST_USER.tenantId };
  } catch (e) {
    console.error('Failed to parse login response:', e.message);
    console.error('Response body:', loginRes.body);
    throw new Error('Authentication failed');
  }
}

export default function (data) {
  if (!data.token) {
    console.error('No authentication token available');
    return;
  }
  
  // Test 1: Get doctors (simple endpoint)
  const doctorsRes = http.get(`${BASE_URL}/doctors`, {
    headers: {
      'Authorization': `Bearer ${data.token}`,
      'X-Tenant-Id': data.tenantId.toString(),
    },
  });
  
  const doctorsOk = check(doctorsRes, {
    'doctors: status is 200': (r) => r.status === 200,
    'doctors: has data': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.data && Array.isArray(body.data);
      } catch (e) {
        console.error('Failed to parse doctors response:', r.body);
        return false;
      }
    },
  });
  
  if (!doctorsOk) {
    console.error('Doctors endpoint failed. Status:', doctorsRes.status);
    console.error('Response:', doctorsRes.body);
    sleep(1);
    return;
  }
  
  // Test 2: Search availability
  const from = new Date();
  from.setDate(from.getDate() + 1);
  from.setHours(0, 0, 0, 0);
  
  const to = new Date(from);
  to.setDate(to.getDate() + 7);
  
  const availabilityUrl = `${BASE_URL}/availability?serviceId=1&from=${from.toISOString()}&to=${to.toISOString()}&limit=3`;
  const availabilityRes = http.get(availabilityUrl, {
    headers: {
      'Authorization': `Bearer ${data.token}`,
      'X-Tenant-Id': data.tenantId.toString(),
    },
  });
  
  check(availabilityRes, {
    'availability: status is 200': (r) => r.status === 200,
    'availability: response time < 300ms': (r) => r.timings.duration < 300,
    'availability: has data': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.data && body.data.availableSlots !== undefined;
      } catch (e) {
        console.error('Failed to parse availability response:', r.body);
        return false;
      }
    },
  });
  
  sleep(1);
}

export function handleSummary(data) {
  console.log('\n=== Simple Load Test Summary ===\n');
  
  const httpReqDuration = data.metrics.http_req_duration;
  if (httpReqDuration && httpReqDuration.values) {
    console.log('HTTP Request Duration:');
    console.log(`  avg: ${(httpReqDuration.values.avg || 0).toFixed(2)}ms`);
    console.log(`  p(95): ${(httpReqDuration.values['p(95)'] || 0).toFixed(2)}ms`);
    if (httpReqDuration.values['p(99)']) {
      console.log(`  p(99): ${httpReqDuration.values['p(99)'].toFixed(2)}ms`);
    }
  }
  
  const httpReqFailed = data.metrics.http_req_failed;
  if (httpReqFailed && httpReqFailed.values) {
    const successRate = (1 - (httpReqFailed.values.rate || 0)) * 100;
    console.log(`\nSuccess Rate: ${successRate.toFixed(2)}%`);
    console.log(`Failed Requests: ${httpReqFailed.values.fails || 0}`);
  }
  
  const checks = data.metrics.checks;
  if (checks && checks.values) {
    const checkRate = (checks.values.rate || 0) * 100;
    console.log(`\nChecks Passed: ${checkRate.toFixed(2)}%`);
  }
  
  console.log('\n================================\n');
  
  return {
    'stdout': '',
  };
}
