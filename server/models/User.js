import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'email must be a valid email address'],
      unique: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'passwordHash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['user', 'admin'],
        message: 'role must be user or admin',
      },
      default: 'user',
    },
  },
  { timestamps: true, toJSON: toJSONOptions }
);

export const User = mongoose.model('User', userSchema);