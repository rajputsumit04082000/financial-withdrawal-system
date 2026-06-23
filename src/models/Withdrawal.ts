import mongoose, { Document, Schema } from 'mongoose';

export enum WithdrawalStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

export interface IWithdrawal extends Document {
  userId: mongoose.Types.ObjectId;
  amountMinorUnits: number;
  destination: string;
  idempotencyKey: string;
  status: WithdrawalStatus;
  failureReason?: string;
  referenceId: string;
  createdAt: Date;
  updatedAt: Date;
}

const withdrawalSchema = new Schema<IWithdrawal>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amountMinorUnits: { type: Number, required: true, min: 1 },
    destination: { type: String, required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: Object.values(WithdrawalStatus),
      default: WithdrawalStatus.PENDING,
    },
    failureReason: { type: String },
    referenceId: { type: String, required: true, unique: true },
  },
  {
    timestamps: true,
  }
);

// Indexes
withdrawalSchema.index({ userId: 1, createdAt: -1 });
withdrawalSchema.index({ status: 1 });

export const Withdrawal = mongoose.models.Withdrawal || mongoose.model<IWithdrawal>('Withdrawal', withdrawalSchema);
