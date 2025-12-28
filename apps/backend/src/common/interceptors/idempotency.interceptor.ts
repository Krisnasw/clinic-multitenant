import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { FastifyRequest, FastifyReply } from 'fastify';
import { RedisService } from '../../shared/redis';
import { IDEMPOTENCY_KEY } from '../decorators/idempotency.decorator';
import * as crypto from 'crypto';

interface CachedResponse {
  statusCode: number;
  body: any;
  headers: Record<string, string>;
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly redisService: RedisService,
  ) { }

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const ttl = this.reflector.get<number>(IDEMPOTENCY_KEY, context.getHandler());

    // If no idempotency metadata, skip
    if (!ttl) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const response = context.switchToHttp().getResponse<FastifyReply>();
    const idempotencyKey = request.headers['x-idempotency-key'] as string;

    // If no idempotency key provided, proceed normally
    if (!idempotencyKey) {
      return next.handle();
    }

    // Validate idempotency key format (UUID or similar)
    if (!this.isValidIdempotencyKey(idempotencyKey)) {
      throw new ConflictException('Invalid X-Idempotency-Key format. Must be a valid UUID or unique string.');
    }

    // Create a unique cache key including tenant and request fingerprint
    const tenantId = request.headers['x-tenant-id'] || 'no-tenant';
    const requestFingerprint = this.createRequestFingerprint(request);
    const cacheKey = `idempotency:${tenantId}:${idempotencyKey}:${requestFingerprint}`;

    try {
      // Check if we have a cached response
      const cachedResponse = await this.getCachedResponse(cacheKey);

      if (cachedResponse) {
        this.logger.debug(`Idempotency hit for key: ${idempotencyKey}`);

        // Set cached headers
        Object.entries(cachedResponse.headers).forEach(([key, value]) => {
          response.header(key, value);
        });

        // Return cached response
        response.status(cachedResponse.statusCode);
        return of(cachedResponse.body);
      }

      // Check if request is in progress (to prevent concurrent duplicate requests)
      const inProgressKey = `${cacheKey}:in-progress`;
      const isInProgress = await this.redisService.exists(inProgressKey);

      if (isInProgress) {
        throw new ConflictException(
          'A request with this X-Idempotency-Key is currently being processed. Please retry after a moment.',
        );
      }

      // Mark request as in progress (with short TTL)
      await this.redisService.set(inProgressKey, '1', 30); // 30 seconds

      // Process the request and cache the response
      return next.handle().pipe(
        tap(async (data) => {
          try {
            const responseToCache: CachedResponse = {
              statusCode: response.statusCode,
              body: data,
              headers: {
                'content-type': 'application/json',
              },
            };

            // Cache the response
            await this.cacheResponse(cacheKey, responseToCache, ttl);

            // Remove in-progress marker
            await this.redisService.del(inProgressKey);

            this.logger.debug(`Cached response for idempotency key: ${idempotencyKey}`);
          } catch (error) {
            this.logger.error('Error caching idempotent response', error);
            // Don't fail the request if caching fails
          }
        }),
      );
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      this.logger.error('Error in idempotency interceptor', error);
      // If Redis fails, proceed with the request (fail open)
      return next.handle();
    }
  }

  private isValidIdempotencyKey(key: string): boolean {
    // Accept UUID format or any alphanumeric string with hyphens/underscores (min 8 chars)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const generalRegex = /^[a-zA-Z0-9\-_.]{8,128}$/;

    return uuidRegex.test(key) || generalRegex.test(key);
  }

  private createRequestFingerprint(request: FastifyRequest): string {
    // Create a fingerprint based on method, URL, and body
    const data = {
      method: request.method,
      url: request.url,
      body: request.body || {},
    };

    return crypto
      .createHash('sha256')
      .update(JSON.stringify(data))
      .digest('hex')
      .substring(0, 16);
  }

  private async getCachedResponse(key: string): Promise<CachedResponse | null> {
    const cached = await this.redisService.get(key);
    if (!cached) {
      return null;
    }

    try {
      return JSON.parse(cached);
    } catch (error) {
      this.logger.error('Error parsing cached response', error);
      return null;
    }
  }

  private async cacheResponse(
    key: string,
    response: CachedResponse,
    ttl: number,
  ): Promise<void> {
    await this.redisService.set(key, JSON.stringify(response), ttl);
  }
}
