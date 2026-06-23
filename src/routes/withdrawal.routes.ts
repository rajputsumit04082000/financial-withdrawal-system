import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { withdrawalController } from '../controllers/WithdrawalController.js';
import { checkIdempotency } from '../middlewares/idempotency.middleware.js';
import { validate } from '../middlewares/validation.middleware.js';

const router = Router();

const createWithdrawalSchema = z.object({
  amount: z.number().int().positive().max(1_000_000_000), // minor units (paisa/cents), max 10M
  destination: z.string().min(3).max(255),
}).strict(); // Rejects unknown fields — prevents mass assignment

/**
 * Temporary stub: in production this would verify a signed JWT and populate req.user.
 * Reads X-User-Id header for local development and integration testing.
 */
const fakeAuth = (req: Request & { user?: { id: string } }, _res: Response, next: NextFunction): void => {
  req.user = { id: req.header('X-User-Id') ?? '64a7f05a9b8e8f0012345678' };
  next();
};

router.post(
  '/withdrawals',
  fakeAuth,
  validate(createWithdrawalSchema),
  checkIdempotency,
  withdrawalController.createWithdrawal.bind(withdrawalController)
);

router.get(
  '/withdrawals/:id',
  fakeAuth,
  withdrawalController.getWithdrawal.bind(withdrawalController)
);

router.get(
  '/wallet',
  fakeAuth,
  withdrawalController.getWallet.bind(withdrawalController)
);

export default router;
