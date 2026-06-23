import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../errors/index.js';

/**
 * Authentication middleware skeleton.
 * In production: verifies a signed JWT and populates req.user.
 * TODO: Implement JWT verification using jsonwebtoken + env.JWT_SECRET.
 */
export const protect = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : undefined;

    if (!token) {
      next(new UnauthorizedError('You are not logged in! Please log in to get access.'));
      return;
    }

    // TODO: const decoded = jwt.verify(token, env.JWT_SECRET);
    // TODO: req.user = { id: decoded.sub };

    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired token'));
  }
};
