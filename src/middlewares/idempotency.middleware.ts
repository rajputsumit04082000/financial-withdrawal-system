import { Request, Response, NextFunction } from 'express';
import { withdrawalRepository } from '../repositories/WithdrawalRepository.js';

const IDEMPOTENCY_KEY_MAX_LENGTH = 100;

export const checkIdempotency = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const idempotencyKey = req.header('X-Idempotency-Key');

  if (!idempotencyKey || idempotencyKey.length > IDEMPOTENCY_KEY_MAX_LENGTH) {
    res.status(400).json({
      error: `X-Idempotency-Key header is required and must be under ${IDEMPOTENCY_KEY_MAX_LENGTH} characters`,
    });
    return;
  }

  try {
    const existing = await withdrawalRepository.getByIdempotencyKey(idempotencyKey);
    if (existing) {
      res.status(200).json({
        message: 'Idempotent request processed',
        data: {
          withdrawalId: existing._id.toString(),
          status: existing.status,
          referenceId: existing.referenceId,
        },
      });
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
};
