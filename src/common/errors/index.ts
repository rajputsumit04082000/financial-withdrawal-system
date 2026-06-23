export { AppError } from './AppError.js';

import { AppError } from './AppError.js';

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string) {
    super(message, 401);
  }
}

/**
 * Thrown when a withdrawal state machine transition is invalid.
 * e.g. attempting PENDING → SUCCESS without going through PROCESSING.
 * Message prefix preserved for test compatibility.
 */
export class InvalidStateTransitionError extends AppError {
  constructor(message: string) {
    super(`InvalidStateTransitionError: ${message}`, 409);
  }
}
