# Financial Withdrawal System

This is a production-grade backend system for processing financial withdrawals safely and securely.

## Core Features

- **Concurrency-Safe:** Prevents double-spending and lost updates during simultaneous withdrawal requests.
- **Idempotency:** Ensures duplicate requests don't result in duplicate transactions using unique `X-Idempotency-Key` headers.
- **Audit Logging:** Immutable transaction logs created for every balance change.
- **State Machine:** Enforces strict transition logic (`PENDING` -> `PROCESSING` -> `SUCCESS` | `FAILED`).
- **Security:** Defends against mass assignment, injects whitelisted payload via Zod validation, uses centralized error handling.
- **Asynchronous Processing:** Enqueues requests for background execution to decouple HTTP response times from database locks.

## Architecture

Follows a strict layered architecture:
- `Controllers`: Handle HTTP req/res, validation, idempotency checks.
- `Services`: Orchestrate business logic, transaction management, background jobs.
- `Repositories`: Encapsulate database interactions, atomic operations.
- `Models`: Mongoose schemas.
- `Middlewares`: Pre-process requests (Auth, Validation, Idempotency, Errors).

## Concurrency Strategy

To ensure zero anomalies during high-concurrency withdrawal bursts:
1. **MongoDB Transactions**: Every processing job starts a `mongoose.ClientSession`.
2. **Atomic Deductions**: In `WalletRepository.deductBalance`, we use `findOneAndUpdate` with `$inc` to deduct balance, AND we add `{ balanceMinorUnits: { $gte: amount } }` to the query filter. This locks the document and ensures the balance never becomes negative, even if multiple processes read the same initial balance.
3. **Rollbacks**: If the balance is insufficient, the wallet deduction returns `null`, the withdrawal state transitions to `FAILED`, an immutable failure log is created, and the transaction commits safely. If a system failure occurs, the transaction rolls back entirely.

## Idempotency Handling

Clients must provide a unique `X-Idempotency-Key` header. 
- A unique index is created on `Withdrawal.idempotencyKey`.
- `idempotency.middleware.ts` checks if this key exists. If it does, the previously recorded result is returned, bypassing the creation phase entirely.

## Security Decisions

1. **Zod Validation**: Strips unknown fields preventing Mass Assignment attacks.
2. **Internal ID generation**: `referenceId` is generated securely on the server (`crypto.randomBytes`).
3. **NoSQL Injection**: Parameterized Mongoose queries prevent NoSQL injections.
4. **Rate Limiting & Helmet**: Handled at the top level `app.ts`.

## Future BullMQ Integration

Currently, background processing is mocked using an `InMemoryQueue`.
To switch to BullMQ:
1. Create a `BullMQ` instance inside `src/utils/Queue.ts`.
2. Swap the `this.queue.push` method to `bullmq.add`.
3. Swap the `process()` handler with `new Worker('withdrawal-queue', handler)`.
4. The service and interface (`Queue<T>`) will remain exactly the same.

## Setup & Running

```bash
# Start MongoDB (Replica Set required for transactions)
docker-compose up -d mongodb

# Install dependencies
npm install

# Run the seed script
npx tsx scripts/seed.ts

# Start the dev server
npm run dev

# Run the integration tests
npx tsx tests/integration/withdrawal.test.ts
```
