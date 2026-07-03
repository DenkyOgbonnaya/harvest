import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { AuthConfig } from './config/configuration';

const INSECURE_JWT_DEFAULT = 'dev-insecure-secret-change-me';

// Make BigInt JSON-serializable (Prisma returns BigInt for kobo columns).
// Kobo values stay well within Number's safe integer range for our use.
(BigInt.prototype as unknown as { toJSON: () => number }).toJSON = function () {
  return Number(this as unknown);
};

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS: permissive by default (any origin), restrict via CORS_ORIGIN (comma-separated).
  const corsOrigin = process.env.CORS_ORIGIN;
  app.enableCors({
    origin: corsOrigin ? corsOrigin.split(',').map((s) => s.trim()) : true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const config = app.get(ConfigService);

  // Fail fast in production on a missing/insecure JWT secret — never sign
  // forgeable tokens with the public dev default.
  const isProd = config.get<string>('nodeEnv') === 'production';
  const auth = config.get<AuthConfig>('auth')!;
  if (isProd && (!process.env.JWT_SECRET || auth.jwtSecret === INSECURE_JWT_DEFAULT)) {
    throw new Error(
      'JWT_SECRET must be set to a strong value in production (it is unset or using the insecure dev default).',
    );
  }
  if (config.get<boolean>('enableDevRoutes')) {
    Logger.warn(
      'ENABLE_DEV_ROUTES is true — /dev/simulate-webhook is live. Safe only on Nomba sandbox; disable for live Nomba.',
      'Bootstrap',
    );
  }

  const port = config.get<number>('port') ?? 3001;
  // Bind to 0.0.0.0 so platforms like Railway/Render can reach the health check
  // (Nest's default listen can bind IPv6-only).
  await app.listen(port, '0.0.0.0');
  Logger.log(`Harvest backend listening on port ${port}`, 'Bootstrap');
}
bootstrap();
