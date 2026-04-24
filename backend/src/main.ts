import 'reflect-metadata';
// NOTE: this app reads secrets from process.env ONLY. It does not load any
// .env file. See SECRETS.md for the supported injection methods
// (1Password CLI, direnv, Doppler, cloud secret manager, or shell exports).
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AppConfigService } from './config/config.service';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { assertNoPlaceholderSecrets } from './config/secrets-guard';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');

  // Refuse to boot if any required secret is missing or still a placeholder.
  assertNoPlaceholderSecrets();

  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  const config = app.get(AppConfigService);
  const port = config.port;
  const isProduction = config.isProduction;

  // ─── Security Headers ────────────────────────────────────────────────────
  app.use(
    helmet({
      contentSecurityPolicy: isProduction,
      crossOriginEmbedderPolicy: isProduction,
      hsts: isProduction
        ? { maxAge: 31536000, includeSubDomains: true, preload: true }
        : false,
    }),
  );

  // ─── CORS ────────────────────────────────────────────────────────────────
  app.enableCors({
    origin: config.cors.origin,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Correlation-ID',
      'X-Tenant-ID',
    ],
    exposedHeaders: ['X-Correlation-ID'],
    credentials: true,
  });

  // ─── Global Prefix + URI Versioning ──────────────────────────────────────
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // ─── Global Validation Pipe ───────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // ─── Global Filters & Interceptors ────────────────────────────────────────
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new LoggingInterceptor(), new TransformInterceptor());

  // ─── Swagger (non-production only) ────────────────────────────────────────
  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Motive Installation Management Platform API')
      .setDescription(
        'Internal API — not for public access.\n\n' +
          'All endpoints require a valid Bearer token except /health and /auth/okta/callback.',
      )
      .setVersion('1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'access-token',
      )
      .addTag('health', 'System health and readiness')
      .addTag('auth', 'Authentication and session management')
      .addTag('projects', 'Installation project lifecycle')
      .addTag('vehicles', 'Vehicle management and CSV upload')
      .addTag('devices', 'Device catalog and allocation')
      .addTag('tasks', 'Task lifecycle and completion')
      .addTag('vendors', 'Vendor registry and assignments')
      .addTag('technicians', 'Technician profiles and scheduling')
      .addTag('billing', 'Billing summary and Coupa push')
      .addTag('audit', 'Immutable audit log')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });

    logger.log(`Swagger docs available at http://localhost:${port}/api/docs`);
  }

  // ─── Graceful Shutdown ────────────────────────────────────────────────────
  app.enableShutdownHooks();

  await app.listen(port, '0.0.0.0');

  logger.log(`Application running on http://localhost:${port}/api/v1`);
  logger.log(`Environment: ${config.nodeEnv}`);
}

bootstrap().catch((err: Error) => {
  new Logger('Bootstrap').error(`Fatal error during startup: ${err.message}`, err.stack);
  process.exit(1);
});
