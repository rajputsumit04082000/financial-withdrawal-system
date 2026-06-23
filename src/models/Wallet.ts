import mongoose, { Document, Schema } from 'mongoose';

export interface IWallet extends Document {
  userId: mongoose.Types.ObjectId;
  balanceMinorUnits: number;
  currency: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const walletSchema = new Schema<IWallet>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    balanceMinorUnits: { type: Number, required: true, default: 0, min: 0 },
    currency: { type: String, required: true, default: 'INR' },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    versionKey: 'version',
  }
);

export const Wallet = mongoose.models.Wallet || mongoose.model<IWallet>('Wallet', walletSchema);
