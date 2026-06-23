import mongoose from 'mongoose';
import { app } from './app.js';
import { env } from './config/env.js';
import { connectMongo } from './database/mongo.connection.js';
import { logger } from './infrastructure/logger/logger.js';
import { withdrawalService } from './services/WithdrawalService.js';

const startServer = async (): Promise<void> => {
  try {
    // Harden Mongoose query behavior before connecting
    mongoose.set('strictQuery', true);

    await connectMongo();

    // Re-enqueue any withdrawals left in PENDING/PROCESSING from a previous crash
    await withdrawalService.recoverStuckWithdrawals();

    const server = app.listen(env.PORT, () => {
      logger.info(`Server running in ${env.NODE_ENV} mode on port ${env.PORT}`);
    });

    process.on('unhandledRejection', (err: Error) => {
      logger.error(err, '❌ UNHANDLED REJECTION — shutting down');
      server.close(() => process.exit(1));
    });

    process.on('uncaughtException', (err: Error) => {
      logger.error(err, '❌ UNCAUGHT EXCEPTION — shutting down');
      process.exit(1);
    });

  } catch (error) {
    logger.error(error as Error, '❌ Failed to start server');
    process.exit(1);
  }
};

startServer();
