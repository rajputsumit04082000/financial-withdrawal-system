import mongoose from 'mongoose';
import { Wallet, IWallet } from '../models/Wallet.js';

export class WalletRepository {
  /**
   * Deducts the specified amount from the user's wallet balance.
   * Concurrency-safe: uses MongoDB atomic $inc with a $gte condition so the
   * balance can never go negative, even under parallel requests.
   *
   * Returns the wallet state BEFORE the deduction (for authoritative audit logging),
   * or null if the user has insufficient balance.
   */
  async deductBalance(
    userId: string | mongoose.Types.ObjectId,
    amountMinorUnits: number,
    session: mongoose.ClientSession
  ): Promise<IWallet | null> {
    return Wallet.findOneAndUpdate(
      {
        userId,
        balanceMinorUnits: { $gte: amountMinorUnits },
      },
      {
        $inc: { balanceMinorUnits: -amountMinorUnits },
      },
      {
        returnDocument: 'before', // Returns state BEFORE the update for authoritative logging
        session,
      }
    );
  }

  /**
   * Retrieves the wallet for a specific user, optionally within a session.
   */
  async getWalletByUserId(
    userId: string | mongoose.Types.ObjectId,
    session?: mongoose.ClientSession
  ): Promise<IWallet | null> {
    return Wallet.findOne({ userId }).session(session ?? null);
  }

  /**
   * Creates a new wallet for a user.
   */
  async createWallet(
    userId: string | mongoose.Types.ObjectId,
    session?: mongoose.ClientSession
  ): Promise<IWallet> {
    const wallet = new Wallet({ userId });
    return wallet.save({ session });
  }
}

export const walletRepository = new WalletRepository();
