import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minLength: [1, 'title must be at least 1 character'],
      maxLength: [100, 'title must be at most 100 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'author is required'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'owner is required'],
    },
    year: {
      type: Number,
      required: [true, 'year is required'],
      min: [1000, 'year must be 1000 or later'],
      validate: {
        validator: (value) =>
          Number.isInteger(value) && value <= new Date().getFullYear(),
        message: 'year must be a whole number and not in the future',
      },
    },
    genre: {
      type: String,
      required: [true, 'genre must not be empty'],
      enum: { values: GENRES, message: 'genre must be one of: ' + GENRES.join(', ') },
      default: 'other',
    },
    read: {
      type: Boolean,
      required: [true, 'read must be true or false'],
      default: false,
    },
    rating: {
      type: Number,
      default: null,
      min: [1, 'rating must be at least 1'],
      max: [5, 'rating must be at most 5'],
      validate: [
        {
          validator: (value) => value === null || Number.isInteger(value),
          message: 'rating must be a whole number',
        },
        {
          validator: function (value) {
            return value === null || this.read === true;
          },
          message: 'rating is allowed only when read is true',
        },
      ],
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          required: [true, 'a tag must not be empty'],
          maxLength: [20, 'a tag must be at most 20 characters'],
        },
      ],
      validate: {
        validator: (tags) => Array.isArray(tags) && tags.length <= 5,
        message: 'tags must be a list of at most 5 tags',
      },
    },
  },
  { timestamps: true, toJSON: toJSONOptions }
);

bookSchema.index(
  { title: 1, author: 1, owner: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);

export const Book = mongoose.model('Book', bookSchema);