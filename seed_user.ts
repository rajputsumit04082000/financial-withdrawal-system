import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User, UserStatus } from './src/models/User.js';

dotenv.config();

async function seedUser() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/secure-payment?directConnection=true');
    console.log('Connected to MongoDB');

    const userId = new mongoose.Types.ObjectId('507f1f77bcf86cd799439011');
    
    const existingUser = await User.findById(userId);
    if (existingUser) {
      console.log('User already exists:', existingUser);
      process.exit(0);
    }

    const newUser = await User.create({
      _id: userId,
      name: 'Test User',
      email: 'testuser@example.com',
      status: UserStatus.ACTIVE
    });

    console.log('Successfully created user:', newUser);
    process.exit(0);
  } catch (error) {
    console.error('Error seeding user:', error);
    process.exit(1);
  }
}

seedUser();
