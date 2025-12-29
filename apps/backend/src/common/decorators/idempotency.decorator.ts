import { SetMetadata } from '@nestjs/common';

export const IDEMPOTENCY_KEY = 'idempotency';

export const Idempotent = (ttl: number = 86400) => SetMetadata(IDEMPOTENCY_KEY, ttl);
