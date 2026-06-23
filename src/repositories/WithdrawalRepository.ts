import mongoose from 'mongoose';
import { Withdrawal, IWithdrawal, WithdrawalStatus } from '../models/Withdrawal.js';
import { InvalidStateTransitionError } from '../common/errors/index.js';

interface UpdateStatusData {
  status: WithdrawalStatus;
  failureReason?: string;
}

export class WithdrawalRepository {
  /**
   * Retrieves a withdrawal by its idempotency key.
   */
  async getByIdempotencyKey(idempotencyKey: string): Promise<IWithdrawal | null> {
    return Withdrawal.findOne({ idempotencyKey });
  }

  /**
   * Retrieves a withdrawal by its ID.
   */
  async getById(id: string | mongoose.Types.ObjectId): Promise<IWithdrawal | null> {
    return Withdrawal.findById(id);
  }

  /**
   * Creates a new pending withdrawal.
   */
  async createPendingWithdrawal(data: {
    userId: string | mongoose.Types.ObjectId;
    amountMinorUnits: number;
    destination: string;
    idempotencyKey: string;
    referenceId: string;
  }): Promise<IWithdrawal> {
    const withdrawal = new Withdrawal({
      ...data,
      status: WithdrawalStatus.PENDING,
    });
    return withdrawal.save();
  }

  /**
   * Updates the status of a withdrawal, enforcing valid state transitions.
   * State machine: PENDING → PROCESSING → SUCCESS | FAILED
   *
   * Throws InvalidStateTransitionError if the current state does not match,
   * which prevents concurrent workers from double-processing a job.
   */
  async updateStatus(
    id: string | mongoose.Types.ObjectId,
    currentStatus: WithdrawalStatus,
    nextStatus: WithdrawalStatus,
    session: mongoose.ClientSession,
    failureReason?: string
  ): Promise<IWithdrawal | null> {
    const updateData: UpdateStatusData = { status: nextStatus };
    if (failureReason) {
      updateData.failureReason = failureReason;
    }

    const result = await Withdrawal.findOneAndUpdate(
      {
        _id: id,
        status: currentStatus, // Enforce current state before transitioning
      },
      { $set: updateData },
      {
        returnDocument: 'after',
        session,
      }
    );

    if (!result) {
      throw new InvalidStateTransitionError(
        `Could not transition withdrawal ${id} from ${currentStatus} to ${nextStatus}`
      );
    }

    return result;
  }
}

export const withdrawalRepository = new WithdrawalRepository();
