import mongoose, { Document, Schema } from 'mongoose';

export enum TransactionType {
  WITHDRAWAL = 'WITHDRAWAL',
  DEPOSIT = 'DEPOSIT',
}

export enum TransactionStatus {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

export interface ITransactionLog extends Document {
  userId: mongoose.Types.ObjectId;
  walletId: mongoose.Types.ObjectId;
  transactionType: TransactionType;
  referenceId: string;
  amountMinorUnits: number;
  balanceBefore: number;
  balanceAfter: number;
  status: TransactionStatus;
  metadata?: Record<string, any>;
  createdAt: Date;
}

const transactionLogSchema = new Schema<ITransactionLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
    transactionType: {
      type: String,
      enum: Object.values(TransactionType),
      required: true,
    },
    referenceId: { type: String, required: true },
    amountMinorUnits: { type: Number, required: true },
    balanceBefore: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    status: {
      type: String,
      enum: Object.values(TransactionStatus),
      required: true,
    },
    metadata: { type: Schema.Types.Mixed },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Insert only
  }
);

// Indexes
transactionLogSchema.index({ userId: 1, createdAt: -1 });
transactionLogSchema.index({ referenceId: 1 });

export const TransactionLog = mongoose.models.TransactionLog || mongoose.model<ITransactionLog>('TransactionLog', transactionLogSchema);
