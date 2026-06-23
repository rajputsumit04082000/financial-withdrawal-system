import { Request, Response, NextFunction } from 'express';
import { logger } from '../../infrastructure/logger/logger.js';
import { AppError } from '../errors/AppError.js';
import { env } from '../../config/env.js';

type HttpError = Error & {
  statusCode?: number;
  status?: string;
  isOperational?: boolean;
};

export const globalErrorHandler = (
  err: HttpError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void => {
  const statusCode = err.statusCode ?? 500;
  const status = err.status ?? 'error';

  if (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') {
    logger.error(err, `[Error] ${err.message}`);
    res.status(statusCode).json({
      status,
      error: err,
      message: err.message,
      stack: err.stack,
    });
    return;
  }

  // Production: only expose details for known operational errors
  if (err instanceof AppError && err.isOperational) {
    res.status(statusCode).json({
      status,
      message: err.message,
    });
  } else {
    logger.error(err, 'ERROR 💥');
    res.status(500).json({
      status: 'error',
      message: 'Something went very wrong!',
    });
  }
};
