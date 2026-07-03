import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

// Make BigInt JSON-serializable (Prisma returns BigInt for kobo columns).
// Kobo values stay well within Number's safe integer range for our use.
(BigInt.prototype as unknown as { toJSON: () => number }).toJSON = function () {
  return Number(this as unknown as bigint);
};

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const config = app.get(ConfigService);
  const port = config.get<number>('port') ?? 3001;
  // Bind to 0.0.0.0 so platforms like Railway/Render can reach the health check
  // (Nest's default listen can bind IPv6-only).
  await app.listen(port, '0.0.0.0');
  Logger.log(`Harvest backend listening on port ${port}`, 'Bootstrap');
}
bootstrap();
