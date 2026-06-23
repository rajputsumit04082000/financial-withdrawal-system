import { Redis } from 'ioredis';
import { env } from '../../config/env.js';
import { logger } from '../logger/logger.js';

let redisClient: any = null;

export const getRedisClient = () => {
  if (!redisClient) {
    redisClient = new Redis({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      retryStrategy(times: number) {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      maxRetriesPerRequest: null
    });

    redisClient.on('connect', () => {
      logger.info('Redis Connected');
    });

    redisClient.on('error', (error: any) => {
      logger.error(error, 'Redis Connection Error:');
    });

    redisClient.on('close', () => {
      logger.warn('⚠️ Redis Connection Closed');
    });
  }

  return redisClient;
};

export const redis = getRedisClient();
