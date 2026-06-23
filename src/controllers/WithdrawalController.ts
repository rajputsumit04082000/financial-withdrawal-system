import { Request, Response } from 'express';
import { withdrawalService } from '../services/WithdrawalService.js';
import { walletRepository } from '../repositories/WalletRepository.js';

/** Extends Express Request to carry the authenticated user set by auth middleware. */
interface AuthenticatedRequest extends Request {
  user?: { id: string };
}

export class WithdrawalController {
  async createWithdrawal(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { amount, destination } = req.body as { amount: number; destination: string };
    const idempotencyKey = req.header('X-Idempotency-Key') as string;
    const userId = req.user?.id ?? 'dummy-user-id';

    const withdrawal = await withdrawalService.initiateWithdrawal({
      userId,
      amountMinorUnits: amount,
      destination,
      idempotencyKey,
    });

    res.status(202).json({
      message: 'Withdrawal initiated',
      data: {
        withdrawalId: withdrawal._id,
        status: withdrawal.status,
      },
    });
  }

  async getWithdrawal(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const withdrawal = await withdrawalService.getWithdrawalById(id);

    if (!withdrawal) {
      res.status(404).json({ error: 'Withdrawal not found' });
      return;
    }

    res.status(200).json({ data: withdrawal });
  }

  async getWallet(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.user?.id ?? 'dummy-user-id';
    const wallet = await walletRepository.getWalletByUserId(userId);

    if (!wallet) {
      res.status(404).json({ error: 'Wallet not found' });
      return;
    }

    res.status(200).json({
      data: {
        balanceMinorUnits: wallet.balanceMinorUnits,
        currency: wallet.currency,
      },
    });
  }
}

export const withdrawalController = new WithdrawalController();
