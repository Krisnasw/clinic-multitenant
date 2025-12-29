/**
 * K6 Load Test - Availability Search
 * 
 * This test simulates 50k bookings/day with peak traffic from 09:00-11:00
 * 
 * Run: k6 run infra/k6/availability-load-test.js
 * 
 * Requirements:
 * - Backend running on http://localhost:3001
 * - Database seeded with test data
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const availabilitySearchDuration = new Trend('availability_search_duration');
const availabilitySearchSuccessRate = new Rate('availability_search_success_rate');

export const options = {
  stages: [
    { duration: '1m', target: 10 },   // Warm up: ramp to 10 users
    { duration: '2m', target: 50 },   // Normal load: 50 concurrent users
    { duration: '3m', target: 100 },  // Peak load: 100 concurrent users (simulates 09:00-11:00)
    { duration: '2m', target: 50 },   // Scale down to normal
    { duration: '1m', target: 0 },    // Cool down
  ],
  thresholds: {
    // 95% of requests should complete under 300ms (requirement)
    'http_req_duration': ['p(95)<300'],
    
    // 99% of requests should complete under 1s
    'http_req_duration': ['p(99)<1000'],
    
    // Less than 1% errors
    'http_req_failed': ['rate<0.01'],
    
    // Custom metric: availability search should be fast
    'availability_search_duration': ['p(95)<300', 'p(99)<500'],
    
    // Success rate should be > 99%
    'availability_search_success_rate': ['rate>0.99'],
  },
};

const BASE_URL = 'http://localhost:3001/api';

// Test data - using seed data from db/seed.sql
const TENANTS = [1, 2];
const SERVICES = [1, 2, 3];

export default function () {
  // Randomly select tenant and service
  const tenantId = TENANTS[Math.floor(Math.random() * TENANTS.length)];
  const serviceId = SERVICES[Math.floor(Math.random() * SERVICES.length)];
  
  // Generate date range (next 7 days)
  const from = new Date();
  from.setDate(from.getDate() + 1);
  from.setHours(0, 0, 0, 0);
  
  const to = new Date(from);
  to.setDate(to.getDate() + 7);
  to.setHours(23, 59, 59, 999);
  
  const fromISO = from.toISOString();
  const toISO = to.toISOString();
  
  // Test 1: Search availability
  const availabilityUrl = `${BASE_URL}/availability?serviceId=${serviceId}&from=${fromISO}&to=${toISO}&limit=3`;
  const availabilityRes = http.get(availabilityUrl, {
    headers: {
      'X-Tenant-Id': tenantId.toString(),
    },
  });
  
  const availabilitySuccess = check(availabilityRes, {
    'availability: status is 200': (r) => r.status === 200,
    'availability: response time < 300ms': (r) => r.timings.duration < 300,
    'availability: has data': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.data && body.data.availableSlots !== undefined;
      } catch (e) {
        return false;
      }
    },
  });
  
  availabilitySearchDuration.add(availabilityRes.timings.duration);
  availabilitySearchSuccessRate.add(availabilitySuccess);
  
  // Test 2: Get doctor schedule (if we have doctors)
  if (Math.random() > 0.5) {
    const doctorId = Math.floor(Math.random() * 3) + 1; // Doctors 1-3 from seed data
    const scheduleUrl = `${BASE_URL}/doctors/${doctorId}/schedule?from=${fromISO}&to=${toISO}`;
    const scheduleRes = http.get(scheduleUrl, {
      headers: {
        'X-Tenant-Id': tenantId.toString(),
      },
    });
    
    check(scheduleRes, {
      'schedule: status is 200': (r) => r.status === 200,
      'schedule: response time < 200ms': (r) => r.timings.duration < 200,
    });
  }
  
  // Test 3: List doctors (lightweight query)
  if (Math.random() > 0.7) {
    const doctorsRes = http.get(`${BASE_URL}/doctors`, {
      headers: {
        'X-Tenant-Id': tenantId.toString(),
      },
    });
    
    check(doctorsRes, {
      'doctors: status is 200': (r) => r.status === 200,
      'doctors: response time < 100ms': (r) => r.timings.duration < 100,
    });
  }
  
  // Simulate user think time (1-3 seconds)
  sleep(Math.random() * 2 + 1);
}

export function handleSummary(data) {
  console.log('\n=== Load Test Summary ===\n');
  
  // Request metrics
  const httpReqDuration = data.metrics.http_req_duration;
  if (httpReqDuration && httpReqDuration.values) {
    console.log('HTTP Request Duration:');
    console.log(`  avg: ${(httpReqDuration.values.avg || 0).toFixed(2)}ms`);
    console.log(`  min: ${(httpReqDuration.values.min || 0).toFixed(2)}ms`);
    console.log(`  max: ${(httpReqDuration.values.max || 0).toFixed(2)}ms`);
    console.log(`  p(95): ${(httpReqDuration.values['p(95)'] || 0).toFixed(2)}ms`);
    console.log(`  p(99): ${(httpReqDuration.values['p(99)'] || 0).toFixed(2)}ms`);
  }
  
  // Custom metrics
  if (data.metrics.availability_search_duration && data.metrics.availability_search_duration.values) {
    const availDuration = data.metrics.availability_search_duration;
    console.log('\nAvailability Search Duration:');
    console.log(`  avg: ${(availDuration.values.avg || 0).toFixed(2)}ms`);
    console.log(`  p(95): ${(availDuration.values['p(95)'] || 0).toFixed(2)}ms`);
    console.log(`  p(99): ${(availDuration.values['p(99)'] || 0).toFixed(2)}ms`);
  }
  
  // Success rate
  const httpReqFailed = data.metrics.http_req_failed;
  if (httpReqFailed && httpReqFailed.values) {
    const successRate = (1 - (httpReqFailed.values.rate || 1)) * 100;
    const totalRequests = (httpReqFailed.values.passes || 0) + (httpReqFailed.values.fails || 0);
    console.log(`\nSuccess Rate: ${successRate.toFixed(2)}%`);
    console.log(`Total Requests: ${totalRequests}`);
    console.log(`Failed Requests: ${httpReqFailed.values.fails || 0}`);
  }
  
  // Thresholds
  console.log('\nThresholds:');
  Object.keys(data.metrics).forEach(metricName => {
    const metric = data.metrics[metricName];
    if (metric.thresholds) {
      Object.keys(metric.thresholds).forEach(thresholdName => {
        const threshold = metric.thresholds[thresholdName];
        const status = threshold.ok ? '✓' : '✗';
        console.log(`  ${status} ${metricName} ${thresholdName}`);
      });
    }
  });
  
  console.log('\n========================\n');
  
  return {
    'infra/k6/results.json': JSON.stringify(data),
  };
}
