import express from 'express';
import mongoose from 'mongoose';
import { redis } from '../infrastructure/redis/redis.connection.js';

const router = express.Router();

router.get('/', async (req, res) => {
  const mongoStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  const redisStatus = redis.status === 'ready' ? 'connected' : 'disconnected';

  const status = (mongoStatus === 'connected' && redisStatus === 'connected') ? 'ok' : 'error';

  res.status(status === 'ok' ? 200 : 503).json({
    status,
    mongodb: mongoStatus,
    redis: redisStatus,
    timestamp: new Date().toISOString()
  });
});

export default router;
