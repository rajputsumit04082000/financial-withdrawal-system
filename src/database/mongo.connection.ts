import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../infrastructure/logger/logger.js';

export const connectMongo = async () => {
  try {
    const conn = await mongoose.connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    logger.info(`MongoDB Connected: ${conn.connection.host}`);

    mongoose.connection.on('error', (err) => {
      logger.error(err, 'MongoDB Connection Error:');
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB Disconnected. Attempting to reconnect...');
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      logger.info('MongoDB connection closed due to application termination');
      process.exit(0);
    });

  } catch (error) {
    logger.error(error as Error, '❌ Failed to connect to MongoDB:');
    process.exit(1);
  }
};
