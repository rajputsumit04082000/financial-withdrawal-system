import mongoose from 'mongoose';
import crypto from 'crypto';
import { withdrawalRepository } from '../repositories/WithdrawalRepository.js';
import { walletRepository } from '../repositories/WalletRepository.js';
import { userRepository } from '../repositories/UserRepository.js';
import { transactionLogRepository } from '../repositories/TransactionLogRepository.js';
import { Withdrawal, WithdrawalStatus, IWithdrawal } from '../models/Withdrawal.js';
import { UserStatus } from '../models/User.js';
import { TransactionType, TransactionStatus } from '../models/TransactionLog.js';
import { withdrawalQueue, WithdrawalJobData } from '../utils/Queue.js';
import { logger } from '../infrastructure/logger/logger.js';

/** Withdrawals stuck in PROCESSING longer than this are eligible for recovery. */
const STUCK_PROCESSING_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

interface InitiateWithdrawalData {
  userId: string;
  amountMinorUnits: number;
  destination: string;
  idempotencyKey: string;
}

export class WithdrawalService {
  /**
   * Initiates a withdrawal request.
   * Returns the existing withdrawal if the idempotency key has been seen before.
   * Otherwise, creates a PENDING record and enqueues it for background processing.
   */
  async initiateWithdrawal(data: InitiateWithdrawalData): Promise<IWithdrawal> {
    // DB-level idempotency check (middleware covers the fast path; this is the authoritative guard)
    const existing = await withdrawalRepository.getByIdempotencyKey(data.idempotencyKey);
    if (existing) {
      logger.info({ withdrawalId: existing._id }, 'Returning existing withdrawal for idempotency key');
      return existing;
    }

    const user = await userRepository.getUserById(data.userId);
    if (!user) {
      throw new Error('User not found');
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new Error('User account is not active');
    }

    const referenceId = `WD_${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

    let withdrawal: IWithdrawal;
    try {
      withdrawal = await withdrawalRepository.createPendingWithdrawal({
        userId: data.userId,
        amountMinorUnits: data.amountMinorUnits,
        destination: data.destination,
        idempotencyKey: data.idempotencyKey,
        referenceId,
      });
    } catch (error: unknown) {
      // Handle concurrent requests racing to create the same idempotency key (E11000 duplicate key)
      if ((error as { code?: number }).code === 11000) {
        logger.warn({ idempotencyKey: data.idempotencyKey }, 'Concurrent idempotency collision handled');
        const raceWinner = await withdrawalRepository.getByIdempotencyKey(data.idempotencyKey);
        if (raceWinner) return raceWinner;
      }
      throw error;
    }

    logger.info({ withdrawalId: withdrawal._id }, 'Created PENDING withdrawal');

    await withdrawalQueue.add('process-withdrawal', {
      withdrawalId: withdrawal._id.toString(),
    });

    return withdrawal;
  }

  /**
   * Processes a withdrawal job in the background.
   * Uses MongoDB sessions + transactions for atomicity, and a state machine
   * for concurrency safety to prevent double-processing.
   */
  async processWithdrawalJob(data: WithdrawalJobData): Promise<void> {
    const { withdrawalId } = data;

    // Skip terminal states — worker idempotency guard
    const existing = await withdrawalRepository.getById(withdrawalId);
    if (existing?.status === WithdrawalStatus.SUCCESS || existing?.status === WithdrawalStatus.FAILED) {
      logger.info({ withdrawalId, status: existing.status }, 'Job idempotent skip: already in terminal state');
      return;
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Transition PENDING → PROCESSING (atomic state lock; throws if already moved by another worker)
        const withdrawal = await withdrawalRepository.updateStatus(
          withdrawalId,
          WithdrawalStatus.PENDING,
          WithdrawalStatus.PROCESSING,
          session
        );

        if (!withdrawal) {
          throw new Error('Invalid state transition or withdrawal not found');
        }

        logger.info({ withdrawalId }, 'Transitioned to PROCESSING');

        const walletBefore = await walletRepository.deductBalance(
          withdrawal.userId,
          withdrawal.amountMinorUnits,
          session
        );

        if (!walletBefore) {
          await this.handleInsufficientBalance(withdrawalId, withdrawal, session);
          return;
        }

        await this.handleSuccessfulDeduction(withdrawalId, withdrawal, walletBefore, session);
      });
    } catch (error) {
      // Transaction rolled back — withdrawal stays in PENDING/PROCESSING for recovery
      logger.error({ withdrawalId, error }, 'Transaction rollback during processing');
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Fetches a withdrawal by ID for status polling.
   */
  async getWithdrawalById(id: string): Promise<IWithdrawal | null> {
    return withdrawalRepository.getById(id);
  }

  /**
   * Recovers stuck withdrawals after a worker crash.
   * - PENDING withdrawals are re-enqueued immediately.
   * - PROCESSING withdrawals older than 5 minutes are reset to PENDING then re-enqueued.
   */
  async recoverStuckWithdrawals(): Promise<void> {
    const stuckThreshold = new Date(Date.now() - STUCK_PROCESSING_THRESHOLD_MS);

    const stuck = await Withdrawal.find({
      $or: [
        { status: WithdrawalStatus.PENDING },
        { status: WithdrawalStatus.PROCESSING, updatedAt: { $lt: stuckThreshold } },
      ],
    });

    if (stuck.length === 0) {
      logger.info('No stuck withdrawals found');
      return;
    }

    logger.info({ count: stuck.length }, 'Found stuck withdrawals to recover');

    for (const w of stuck) {
      // Defensive guard — should never happen given the query filter, but critical to verify
      if (w.status === WithdrawalStatus.SUCCESS || w.status === WithdrawalStatus.FAILED) {
        logger.warn({ withdrawalId: w._id }, 'CRITICAL: Attempted to recover a terminal state withdrawal — skipping');
        continue;
      }

      logger.info({ withdrawalId: w._id, previousStatus: w.status }, 'Recovering stuck withdrawal');

      if (w.status === WithdrawalStatus.PROCESSING) {
        // Use raw collection update to bypass Mongoose timestamps auto-set
        await Withdrawal.collection.updateOne(
          { _id: w._id },
          { $set: { status: WithdrawalStatus.PENDING } }
        );
      }

      await withdrawalQueue.add('recover', { withdrawalId: w._id.toString() });
    }
  }

  // ─── Private Helpers ──────────────────────────────────────────────────────

  /**
   * Records the failure for an insufficient-balance withdrawal.
   * Marks the withdrawal as FAILED and appends a FAILED transaction log.
   */
  private async handleInsufficientBalance(
    withdrawalId: string,
    withdrawal: IWithdrawal,
    session: mongoose.ClientSession
  ): Promise<void> {
    logger.warn({ withdrawalId, userId: withdrawal.userId }, 'Insufficient balance for withdrawal');

    await withdrawalRepository.updateStatus(
      withdrawalId,
      WithdrawalStatus.PROCESSING,
      WithdrawalStatus.FAILED,
      session,
      'INSUFFICIENT_BALANCE'
    );

    // Fetch the current wallet to record the unmodified balance in the audit log
    const lockedWallet = await walletRepository.getWalletByUserId(withdrawal.userId, session);
    const currentBalance = lockedWallet?.balanceMinorUnits ?? 0;

    await transactionLogRepository.appendLog(
      {
        userId: withdrawal.userId,
        walletId: lockedWallet?._id ?? new mongoose.Types.ObjectId(),
        transactionType: TransactionType.WITHDRAWAL,
        referenceId: withdrawal.referenceId,
        amountMinorUnits: withdrawal.amountMinorUnits,
        balanceBefore: currentBalance,
        balanceAfter: currentBalance, // Balance unchanged on failure
        status: TransactionStatus.FAILED,
        metadata: { reason: 'INSUFFICIENT_BALANCE' },
      },
      session
    );
  }

  /**
   * Records the success for a completed balance deduction.
   * Marks the withdrawal as SUCCESS and appends a SUCCESS transaction log.
   */
  private async handleSuccessfulDeduction(
    withdrawalId: string,
    withdrawal: IWithdrawal,
    walletBefore: Awaited<ReturnType<typeof walletRepository.deductBalance>> & object,
    session: mongoose.ClientSession
  ): Promise<void> {
    const balanceBefore = walletBefore.balanceMinorUnits;
    const balanceAfter = balanceBefore - withdrawal.amountMinorUnits;

    await withdrawalRepository.updateStatus(
      withdrawalId,
      WithdrawalStatus.PROCESSING,
      WithdrawalStatus.SUCCESS,
      session
    );

    logger.info({ withdrawalId }, 'Transitioned to SUCCESS');

    await transactionLogRepository.appendLog(
      {
        userId: withdrawal.userId,
        walletId: walletBefore._id,
        transactionType: TransactionType.WITHDRAWAL,
        referenceId: withdrawal.referenceId,
        amountMinorUnits: withdrawal.amountMinorUnits,
        balanceBefore,
        balanceAfter,
        status: TransactionStatus.SUCCESS,
      },
      session
    );
  }
}

export const withdrawalService = new WithdrawalService();

// Register the worker handler for the in-memory queue
withdrawalQueue.process(async (data: WithdrawalJobData) => {
  await withdrawalService.processWithdrawalJob(data);
});
