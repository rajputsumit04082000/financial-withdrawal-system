import mongoose from 'mongoose';
import { User, IUser, UserStatus } from '../models/User.js';

export class UserRepository {
  /**
   * Retrieves a user by their ID.
   */
  async getUserById(
    userId: string | mongoose.Types.ObjectId,
    session?: mongoose.ClientSession
  ): Promise<IUser | null> {
    return User.findById(userId).session(session ?? null);
  }
}

export const userRepository = new UserRepository();
