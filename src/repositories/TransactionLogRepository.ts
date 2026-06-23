import mongoose from 'mongoose';
import { TransactionLog, ITransactionLog, TransactionType, TransactionStatus } from '../models/TransactionLog.js';

export interface AppendLogData {
  userId: string | mongoose.Types.ObjectId;
  walletId: string | mongoose.Types.ObjectId;
  transactionType: TransactionType;
  referenceId: string;
  amountMinorUnits: number;
  balanceBefore: number;
  balanceAfter: number;
  status: TransactionStatus;
  metadata?: Record<string, unknown>;
}

export class TransactionLogRepository {
  /**
   * Appends a new immutable transaction log entry.
   * Must always be called within an active MongoDB session/transaction.
   */
  async appendLog(data: AppendLogData, session: mongoose.ClientSession): Promise<ITransactionLog> {
    const logs = await TransactionLog.create([data], { session });
    return logs[0];
  }
}

export const transactionLogRepository = new TransactionLogRepository();
