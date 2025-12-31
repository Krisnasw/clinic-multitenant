import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { ConfigService } from 'src/infrastructure/config';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(RedisService.name);
    private client: Redis;

    constructor(private readonly configService: ConfigService) { }

    async onModuleInit() {
        const redisEnabled = this.configService.redis.enabled;

        if (!redisEnabled) {
            this.logger.log('Redis is disabled');
            return;
        }

        const redisUrl = this.configService.redis.url;

        if (redisUrl) {
            this.client = new Redis(redisUrl);
        } else {
            this.client = new Redis({
                host: this.configService.redis.host || 'localhost',
                port: this.configService.redis.port || 6379,
                password: this.configService.redis.password,
                keyPrefix: this.configService.redis.prefix || 'noscai:',
            });
        }

        this.client.on('connect', () => {
            this.logger.log('Redis connected');
        });

        this.client.on('error', (err) => {
            this.logger.error('Redis connection error', err);
        });
    }

    async onModuleDestroy() {
        if (!this.client) {
            return;
        }
        await this.client.quit();
        this.logger.log('Redis connection closed');
    }

    getClient(): Redis {
        return this.client;
    }

    async get(key: string): Promise<string | null> {
        return this.client.get(key);
    }

    async set(key: string, value: string, ttl?: number): Promise<void> {
        if (ttl) {
            await this.client.setex(key, ttl, value);
        } else {
            await this.client.set(key, value);
        }
    }

    async del(key: string): Promise<void> {
        await this.client.del(key);
    }

    async exists(key: string): Promise<boolean> {
        return (await this.client.exists(key)) === 1;
    }
}