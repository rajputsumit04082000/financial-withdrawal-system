import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Wallet } from './src/models/Wallet';

dotenv.config();

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/secure-payment?directConnection=true');
    console.log('Connected to MongoDB');

    const userId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439011');
    
    // Check if wallet exists
    const existingWallet = await Wallet.findOne({ userId });
    if (existingWallet) {
      console.log('Wallet already exists for this user:', existingWallet);
      process.exit(0);
    }

    // Create a new wallet with 100000 minor units (1000 of whatever currency)
    const newWallet = await Wallet.create({
      userId,
      balanceMinorUnits: 100000,
      currency: 'INR'
    });

    console.log('Successfully created wallet:', newWallet);
    process.exit(0);
  } catch (error) {
    console.error('Error seeding wallet:', error);
    process.exit(1);
  }
}

seed();
