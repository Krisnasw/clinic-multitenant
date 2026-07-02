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

    if (!ttl) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const response = context.switchToHttp().getResponse<FastifyReply>();
    const idempotencyKey = request.headers['x-idempotency-key'] as string;

    if (!idempotencyKey) {
      return next.handle();
    }

    if (!this.isValidIdempotencyKey(idempotencyKey)) {
      throw new ConflictException('Invalid X-Idempotency-Key format. Must be a valid UUID or unique string.');
    }

    const tenantId = request.headers['x-tenant-id'] || 'no-tenant';
    const requestFingerprint = this.createRequestFingerprint(request);
    const cacheKey = `idempotency:${tenantId}:${idempotencyKey}:${requestFingerprint}`;

    try {

      const cachedResponse = await this.getCachedResponse(cacheKey);

      if (cachedResponse) {
        this.logger.debug(`Idempotency hit for key: ${idempotencyKey}`);

        Object.entries(cachedResponse.headers).forEach(([key, value]) => {
          response.header(key, value);
        });

        response.status(cachedResponse.statusCode);
        return of(cachedResponse.body);
      }

      const inProgressKey = `${cacheKey}:in-progress`;
      const isInProgress = await this.redisService.exists(inProgressKey);

      if (isInProgress) {
        throw new ConflictException(
          'A request with this X-Idempotency-Key is currently being processed. Please retry after a moment.',
        );
      }

      await this.redisService.set(inProgressKey, '1', 30); // 30 seconds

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

            await this.cacheResponse(cacheKey, responseToCache, ttl);

            await this.redisService.del(inProgressKey);

            this.logger.debug(`Cached response for idempotency key: ${idempotencyKey}`);
          } catch (error) {
            this.logger.error('Error caching idempotent response', error);

            // Clean up the in-progress marker to avoid blocking future requests
            try {
              await this.redisService.del(inProgressKey);
              this.logger.debug(`Cleaned up in-progress marker for idempotency key: ${idempotencyKey}`);
            } catch (cleanupError) {
              this.logger.error('Failed to clean up in-progress marker', cleanupError);
            }
          }
        }),
      );
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      this.logger.error('Error in idempotency interceptor', error);

      return next.handle();
    }
  }

  private isValidIdempotencyKey(key: string): boolean {

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const generalRegex = /^[a-zA-Z0-9\-_.]{8,128}$/;

    return uuidRegex.test(key) || generalRegex.test(key);
  }

  private createRequestFingerprint(request: FastifyRequest): string {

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
