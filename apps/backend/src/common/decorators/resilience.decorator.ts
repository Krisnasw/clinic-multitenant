import { UseResilience } from 'nestjs-resilience';
import {
  CircuitBreakerStrategy,
  RetryStrategy,
  TimeoutStrategy,
  BulkheadStrategy,
  ThrottleStrategy,
} from 'nestjs-resilience';

/**
 * Apply circuit breaker pattern to prevent cascading failures
 * Opens circuit after threshold of failures, preventing further calls
 */
export function WithCircuitBreaker(options?: {
  errorThresholdPercentage?: number;
  sleepWindowInMilliseconds?: number;
  requestVolumeThreshold?: number;
}) {
  return UseResilience(
    new CircuitBreakerStrategy({
      errorThresholdPercentage: options?.errorThresholdPercentage ?? 50,
      sleepWindowInMilliseconds: options?.sleepWindowInMilliseconds ?? 30000,
      requestVolumeThreshold: options?.requestVolumeThreshold ?? 10,
    }),
  );
}

/**
 * Apply retry pattern for transient failures
 * Automatically retries failed operations with exponential backoff
 */
export function WithRetry(options?: {
  maxRetries?: number;
  maxDelay?: number;
  scaleFactor?: number;
}) {
  return UseResilience(
    new RetryStrategy({
      maxRetries: options?.maxRetries ?? 3,
      maxDelay: options?.maxDelay ?? 5000,
      scaleFactor: options?.scaleFactor ?? 2,
    }),
  );
}

/**
 * Apply timeout pattern to prevent hanging operations
 */
export function WithTimeout(duration: number = 30000) {
  return UseResilience(new TimeoutStrategy(duration));
}

/**
 * Apply bulkhead pattern to limit concurrent executions
 */
export function WithBulkhead(options?: {
  maxConcurrent?: number;
  maxQueue?: number;
}) {
  return UseResilience(
    new BulkheadStrategy({
      maxConcurrent: options?.maxConcurrent ?? 10,
      maxQueue: options?.maxQueue ?? 20,
    }),
  );
}

/**
 * Apply throttle pattern for rate limiting
 */
export function WithThrottle(options?: {
  limit?: number;
  ttl?: number;
}) {
  return UseResilience(
    new ThrottleStrategy({
      limit: options?.limit ?? 100,
      ttl: options?.ttl ?? 60000,
    }),
  );
}

/**
 * Apply fallback pattern to provide alternative response on failure
 */
export function WithFallback(fallbackFn: (...args: any[]) => any) {
  return UseResilience(
    new CircuitBreakerStrategy({
      fallback: fallbackFn,
    }),
  );
}

/**
 * Apply comprehensive resilience patterns for critical operations
 * Combines circuit breaker, retry, and timeout
 */
export function Resilient(options?: {
  timeout?: number;
  maxRetries?: number;
  errorThresholdPercentage?: number;
  maxConcurrent?: number;
}) {
  return UseResilience(
    new TimeoutStrategy(options?.timeout ?? 30000),
    new RetryStrategy({
      maxRetries: options?.maxRetries ?? 3,
      maxDelay: 5000,
      scaleFactor: 2,
    }),
    new CircuitBreakerStrategy({
      errorThresholdPercentage: options?.errorThresholdPercentage ?? 50,
      sleepWindowInMilliseconds: 30000,
      requestVolumeThreshold: 10,
    }),
    new BulkheadStrategy({
      maxConcurrent: options?.maxConcurrent ?? 10,
      maxQueue: 20,
    }),
  );
}

/**
 * Apply resilience patterns for database operations
 * Shorter timeout, fewer retries, higher concurrency
 */
export function ResilientDatabase() {
  return UseResilience(
    new TimeoutStrategy(10000), // 10 second timeout
    new RetryStrategy({
      maxRetries: 2,
      maxDelay: 2000,
      scaleFactor: 2,
    }),
    new BulkheadStrategy({
      maxConcurrent: 50,
      maxQueue: 100,
    }),
  );
}

/**
 * Apply resilience patterns for external API calls
 * Longer timeout, more retries, circuit breaker
 */
export function ResilientExternalApi() {
  return UseResilience(
    new TimeoutStrategy(30000), // 30 second timeout
    new RetryStrategy({
      maxRetries: 3,
      maxDelay: 10000,
      scaleFactor: 2,
    }),
    new CircuitBreakerStrategy({
      errorThresholdPercentage: 30, // Aggressive circuit breaker
      sleepWindowInMilliseconds: 60000,
      requestVolumeThreshold: 5,
    }),
    new BulkheadStrategy({
      maxConcurrent: 5,
      maxQueue: 10,
    }),
  );
}
