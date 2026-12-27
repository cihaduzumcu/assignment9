import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minLength: [1, 'name must be at least 1 character'],
      maxLength: [100, 'name must be at most 100 characters'],
      unique: true,
    },
    born: {
      type: Number,
      min: [1000, 'born must be 1000 or later'],
      validate: {
        validator: (value) =>
          Number.isInteger(value) && value <= new Date().getFullYear(),
        message: 'born must be a whole number and not in the future',
      },
    },
  },
  { timestamps: true, toJSON: toJSONOptions }
);

export const Author = mongoose.model('Author', authorSchema);