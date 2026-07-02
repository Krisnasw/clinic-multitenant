import * as dotenv from 'dotenv';
import { Logger, LogLevel } from '@nestjs/common';

export class ConfigService {
  private readonly logger = new Logger(ConfigService.name)

  constructor() {
    dotenv.config({
      path: `.env`,
    });

    for (const envName of Object.keys(process.env)) {
      process.env[envName] = process.env[envName]?.replace(/\\n/g, '\n');
    }

    if (this.nodeEnv === 'development') {
      this.logger.log('Environment variables loaded');
    }
  }

  public get(key: string): string {
    return process.env[key] || '';
  }

  public getNumber(key: string): number {
    return Number(this.get(key));
  }

  public getBoolean(key: string): boolean {
    return this.get(key) === 'true';
  }

  get nodeEnv(): string {
    return this.get('NODE_ENV') || 'development';
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get isDevelopment(): boolean {
    return this.nodeEnv === 'development';
  }

  get app() {
    return {
      name: this.get('APP_NAME') || 'Clinic Scheduling API',
      env: this.nodeEnv,
      version: this.get('API_VERSION') || '1.0.0',
      url: this.get('API_URL') || 'http://localhost:3001',
      port: this.getNumber('PORT') || 3001,
      host: this.get('HOST') || '0.0.0.0',
      prefix: this.get('API_PREFIX') || 'api',
      timezone: this.get('APP_TIMEZONE') || 'Europe/Berlin',
      corsOrigin: this.get('CORS_ORIGIN') || 'http://localhost:3000',
    };
  }

  get database() {
    const host = this.get('DB_HOST') || 'localhost';
    const port = this.getNumber('DB_PORT') || 5432;
    const username = this.get('DB_USERNAME') || 'postgres';
    const password = this.get('DB_PASSWORD') || 'postgres';
    const database = this.get('DB_DATABASE') || 'clinic_scheduling';
    const ssl = this.getBoolean('DB_SSL');
    const logging = this.getBoolean('DB_LOGGING');

    return {
      host,
      port,
      username,
      password,
      database,
      ssl,
      logging,
      connectionString: `postgres://${username}:${password}@${host}:${port}/${database}`,
    };
  }

  get databaseConnectionString(): string {
    return this.get('DATABASE_URL') || this.database.connectionString;
  }

  get swagger() {
    return {
      enabled: this.getBoolean('SWAGGER_ENABLED') !== false,
      path: this.get('SWAGGER_PATH') || 'docs',
      title: this.get('SWAGGER_TITLE') || 'Multi-Tenant Clinic Scheduling API',
      description:
        this.get('SWAGGER_DESCRIPTION') ||
        'API for managing appointments, availability, and schedules in a multi-tenant clinic system',
      version: this.get('SWAGGER_VERSION') || '1.0.0',
      scheme: this.get('SWAGGER_SCHEME') === 'https' ? 'https' : 'http',
    };
  }

  get jwt() {
    const secret = this.get('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required');
    }

    const refreshSecret = this.get('JWT_REFRESH_SECRET');
    if (!refreshSecret) {
      throw new Error('JWT_REFRESH_SECRET environment variable is required');
    }

    return {
      secret,
      expiresIn: this.get('JWT_EXPIRES_IN') || '7d',
      refreshSecret,
      refreshExpiresIn: this.get('JWT_REFRESH_EXPIRES_IN') || '30d',
    };
  }

  get redis() {
    return {
      enabled: this.getBoolean('REDIS_ENABLED'),
      host: this.get('REDIS_HOST') || '127.0.0.1',
      port: this.getNumber('REDIS_PORT') || 6379,
      password: this.get('REDIS_PASSWORD'),
      db: this.getNumber('REDIS_DB') || 0,
      prefix: this.get('REDIS_PREFIX') || 'clinic:',
      ttl: this.getNumber('REDIS_TTL') || 3600,
      url: this.get('REDIS_URL') || null,
    };
  }

  get log() {
    let logLevels: LogLevel[] = ['log', 'warn', 'error'];

    if (this.isDevelopment) {
      logLevels = ['log', 'warn', 'error', 'verbose', 'debug'];
    }

    if (this.get('LOG_LEVELS')) {
      logLevels = this.get('LOG_LEVELS').split(',') as LogLevel[];
    }

    return {
      enabled: this.getBoolean('LOG_ENABLED') !== false,
      levels: logLevels,
      pretty: this.isDevelopment,
    };
  }

  get rateLimit() {
    return {
      enabled: this.getBoolean('RATE_LIMIT_ENABLED'),
      windowMs: this.getNumber('RATE_LIMIT_WINDOW_MS') || 15 * 60 * 1000, // 15 minutes
      max: this.getNumber('RATE_LIMIT_MAX') || 100, // limit each IP to 100 requests per windowMs
    };
  }

  get multiTenant() {
    return {
      headerKey: this.get('TENANT_HEADER_KEY') || 'X-Tenant-Id',
      required: this.getBoolean('TENANT_REQUIRED') !== false,
    };
  }

  get aws() {
    return {
      enabled: this.getBoolean('AWS_ENABLED'),
      accessKeyId: this.get('AWS_ACCESS_KEY_ID'),
      secretAccessKey: this.get('AWS_SECRET_ACCESS_KEY'),
      region: this.get('AWS_REGION') || 'eu-central-1',
      s3: {
        bucket: this.get('AWS_S3_BUCKET'),
        publicUrl: this.get('AWS_S3_PUBLIC_URL'),
      },
    };
  }

  get scheduling() {
    return {
      defaultBufferBeforeMin: this.getNumber('SCHEDULING_DEFAULT_BUFFER_BEFORE') || 5,
      defaultBufferAfterMin: this.getNumber('SCHEDULING_DEFAULT_BUFFER_AFTER') || 10,
      maxAdvanceBookingDays: this.getNumber('SCHEDULING_MAX_ADVANCE_DAYS') || 90,
      minAdvanceBookingHours: this.getNumber('SCHEDULING_MIN_ADVANCE_HOURS') || 1,
      slotDurationMin: this.getNumber('SCHEDULING_SLOT_DURATION') || 15,
      availabilitySlotsLimit: this.getNumber('SCHEDULING_AVAILABILITY_LIMIT') || 3,
    };
  }

  validateConfig(): void {
    const required = [
      'DATABASE_URL',
      'JWT_SECRET',
      'JWT_REFRESH_SECRET'
    ];

    const missing = required.filter((key) => !this.get(key));

    if (missing.length > 0) {
      throw new Error(
        `Missing required environment variables: ${missing.join(', ')}`,
      );
    }
  }
}