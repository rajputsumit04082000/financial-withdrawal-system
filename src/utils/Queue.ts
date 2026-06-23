import { logger } from '../infrastructure/logger/logger.js';

export type JobHandler<T> = (data: T) => Promise<void>;

/** MongoDB write conflict error code */
const MONGO_WRITE_CONFLICT_CODE = 112;

/** Base delay for exponential backoff retries (ms) */
const RETRY_BASE_DELAY_MS = 100;

/** Maximum delay cap for exponential backoff retries (ms) */
const RETRY_MAX_DELAY_MS = 2000;

/**
 * In-memory queue abstraction that simulates a message broker (e.g., BullMQ).
 * Can be replaced with BullMQ by implementing the same interface.
 *
 * Features:
 * - Configurable concurrency for parallel job processing
 * - Exponential backoff retry for transient MongoDB errors (WriteConflict, TransientTransactionError)
 */
export class Queue<T> {
  private readonly queue: T[] = [];
  private handler: JobHandler<T> | null = null;
  private activeWorkers = 0;
  private readonly name: string;
  private readonly concurrency: number;
  private readonly maxRetries: number;

  constructor(name: string, options?: { concurrency?: number; maxRetries?: number }) {
    this.name = name;
    this.concurrency = options?.concurrency ?? 5;
    this.maxRetries = options?.maxRetries ?? 3;
  }

  /** Registers a worker function to process jobs. */
  process(handler: JobHandler<T>): void {
    this.handler = handler;
    logger.info(`Worker registered for queue: ${this.name}`);
  }

  /** Adds a job to the queue and triggers processing. */
  async add(jobName: string, data: T): Promise<void> {
    logger.info({ jobName, queue: this.name }, 'Job added to queue');
    this.queue.push(data);
    this.drain();
  }

  /** Returns the number of jobs pending or actively being processed. */
  pendingCount(): number {
    return this.queue.length + this.activeWorkers;
  }

  private drain(): void {
    if (!this.handler) return;
    while (this.activeWorkers < this.concurrency && this.queue.length > 0) {
      const data = this.queue.shift();
      if (data !== undefined) {
        this.activeWorkers++;
        this.executeWithRetry(data, 0).finally(() => {
          this.activeWorkers--;
          this.drain();
        });
      }
    }
  }

  private async executeWithRetry(data: T, attempt: number): Promise<void> {
    try {
      await this.handler!(data);
    } catch (error: unknown) {
      const err = error as {
        errorLabels?: { includes?: (label: string) => boolean };
        code?: number;
        codeName?: string;
        errorResponse?: { code?: number };
        hasErrorLabel?: (label: string) => boolean;
      };

      const isTransient =
        err?.errorLabels?.includes?.('TransientTransactionError') ||
        err?.code === MONGO_WRITE_CONFLICT_CODE ||
        err?.codeName === 'WriteConflict' ||
        err?.errorResponse?.code === MONGO_WRITE_CONFLICT_CODE ||
        err?.hasErrorLabel?.('TransientTransactionError');

      if (isTransient && attempt < this.maxRetries) {
        const delay = Math.min(RETRY_BASE_DELAY_MS * Math.pow(2, attempt), RETRY_MAX_DELAY_MS);
        logger.warn({ queue: this.name, attempt: attempt + 1, delay }, 'Retrying transient error');
        await new Promise<void>((resolve) => setTimeout(resolve, delay));
        return this.executeWithRetry(data, attempt + 1);
      }

      logger.error({ error, queue: this.name, attempt }, 'Job failed — no more retries');
    }
  }
}

export interface WithdrawalJobData {
  withdrawalId: string;
}

export const withdrawalQueue = new Queue<WithdrawalJobData>('withdrawal-queue', {
  concurrency: 10,
  maxRetries: 3,
});
