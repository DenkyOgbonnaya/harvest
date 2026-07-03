import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { PAYOUT_QUEUE, SETTLEMENT_QUEUE, SMS_QUEUE } from './queue.constants';

/**
 * Build an ioredis connection for BullMQ. Prefers REDIS_URL (managed Redis on
 * Render/Railway — carries auth and, for rediss://, TLS); falls back to host/port
 * for local docker-compose.
 */
function buildRedisConnection(
  url: string | undefined,
  host: string,
  port: number,
) {
  if (url) {
    const u = new URL(url);
    return {
      host: u.hostname,
      port: Number(u.port || 6379),
      username: u.username || undefined,
      password: u.password || undefined,
      tls: u.protocol === 'rediss:' ? {} : undefined,
      // some managed hosts (Render/Upstash) resolve over IPv6
      family: 0 as const,
    };
  }
  return { host, port };
}

/**
 * Central BullMQ wiring: one Redis connection plus the three queues that carry
 * the settlement rail's async work. Exported so feature modules can inject the
 * queues and register processors.
 */
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: buildRedisConnection(
          config.get<string>('redis.url'),
          config.get<string>('redis.host')!,
          config.get<number>('redis.port')!,
        ),
      }),
    }),
    BullModule.registerQueue(
      {
        name: SETTLEMENT_QUEUE,
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      },
      {
        name: PAYOUT_QUEUE,
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: 'exponential', delay: 3000 },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      },
      {
        name: SMS_QUEUE,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
