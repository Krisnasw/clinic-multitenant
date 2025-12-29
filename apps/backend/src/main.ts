import { NestFactory, Reflector } from '@nestjs/core';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ClassSerializerInterceptor, Logger, NestInterceptor, ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ConfigService } from './infrastructure/config';
import helmet from '@fastify/helmet';
import fastifyCsrf from '@fastify/csrf-protection';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { HttpExceptionFilter } from './common/filters';
import { initializeOtel } from './shared/telemetry/otel';

initializeOtel()

async function bootstrap() {
  const logger = new Logger('ClinicOS')
  const configService = new ConfigService();

  configService.validateConfig();

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
    {
      logger: configService.log.levels,
    },
  );

  // Global exception filter - must be registered first
  app.useGlobalFilters(new HttpExceptionFilter());

  const globalInterceptors: NestInterceptor[] = [
    new LoggingInterceptor(),
    new ClassSerializerInterceptor(app.get(Reflector))
  ]

  app.useGlobalInterceptors(...globalInterceptors)

  // Set global API prefix
  app.setGlobalPrefix('api')

  app.enableCors({
    origin: configService.app.corsOrigin || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.register(helmet)
  app.register(fastifyCsrf)

  if (configService.swagger.enabled) {
    const config = new DocumentBuilder()
      .setTitle(configService.swagger.title)
      .setDescription(configService.swagger.description)
      .setVersion(configService.swagger.version)
      .addServer(`${configService.swagger.scheme}://localhost:${configService.app.port}`, 'Local development')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'Authorization',
          description: 'Enter JWT token',
          in: 'header',
        },
        'bearer',
      )
      .addApiKey(
        {
          type: 'apiKey',
          name: configService.multiTenant.headerKey,
          in: 'header',
          description: 'Tenant ID for multi-tenant isolation (required for all endpoints)',
        },
        'X-Tenant-Id',
      )
      .addApiKey(
        {
          type: 'apiKey',
          name: 'X-Idempotency-Key',
          in: 'header',
          description: 'Optional idempotency key (UUID format) to prevent duplicate requests. Valid for 24 hours.',
        },
        'X-Idempotency-Key',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup(configService.swagger.path, app, document);
  }

  const { port, host } = configService.app;

  await app.listen(port, host);

  logger.log(`Application is running on: http://${host}:${port}`);
  logger.log(`Environment: ${configService.nodeEnv}`);

  if (configService.swagger.enabled) {
    logger.log(`Swagger documentation: http://${host}:${port}/${configService.swagger.path}`);
  }
}

bootstrap();
