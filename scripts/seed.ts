import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User, UserStatus } from '../src/models/User.js';
import { Wallet } from '../src/models/Wallet.js';

dotenv.config();

const seed = async () => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/financial_withdrawal';
    await mongoose.connect(uri);
    console.log('Connected to MongoDB');

    // Clear existing data (Optional, be careful in prod!)
    await User.deleteMany({});
    await Wallet.deleteMany({});

    // Create Dummy Users
    const activeUser = await User.create({
      name: 'Active User',
      email: 'active@example.com',
      status: UserStatus.ACTIVE,
    });

    const blockedUser = await User.create({
      name: 'Blocked User',
      email: 'blocked@example.com',
      status: UserStatus.BLOCKED,
    });

    // Create Wallets
    await Wallet.create({
      userId: activeUser._id,
      balanceMinorUnits: 100000, // 1000.00
      currency: 'INR',
    });

    await Wallet.create({
      userId: blockedUser._id,
      balanceMinorUnits: 50000, // 500.00
      currency: 'INR',
    });

    console.log('Database seeded successfully');
    console.log(`Active User ID: ${activeUser._id}`);
    console.log(`Blocked User ID: ${blockedUser._id}`);

    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seed();
