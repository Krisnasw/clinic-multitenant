import { SetMetadata } from '@nestjs/common';

export const IDEMPOTENCY_KEY = 'idempotency';

/**
 * Decorator to enable idempotency for an endpoint
 * @param ttl Time to live in seconds (default: 24 hours)
 */
export const Idempotent = (ttl: number = 86400) => SetMetadata(IDEMPOTENCY_KEY, ttl);
