import mongoose from 'mongoose';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

const authors = [
  { name: 'J.R.R. Tolkien', born: 1892 },
  { name: 'George Orwell', born: 1903 },
  { name: 'Stephen Hawking', born: 1942 },
  { name: 'Yuval Noah Harari', born: 1976 },
  { name: 'Frank Herbert', born: 1920 },
  { name: 'Patrick Rothfuss', born: 1973 },
  { name: 'Halil Cibran', born: 1883 }
];

const books = [
  { title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 5, tags: ['classic', 'adventure'] },
  { title: '1984', author: 'George Orwell', year: 1949, genre: 'fiction', read: true, rating: 4, tags: ['classic', 'dystopia'] },
  { title: 'A Brief History of Time', author: 'Stephen Hawking', year: 1988, genre: 'science', tags: ['physics'] },
  { title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history', read: true },
  { title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', tags: ['space', 'classic'] },
  { title: 'The Name of the Wind', author: 'Patrick Rothfuss', year: 2007, genre: 'fantasy', read: true, rating: 3 },
  { title: 'Ermiş', author: 'Halil Cibran', year: 1923, genre: 'other', read: true, rating: 5, tags: ['essay'] },
  { title: 'Deli', author: 'Halil Cibran', year: 1918, genre: 'other', read: true, rating: 4, tags: ['poem'] }
];

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init()]);

  await Book.deleteMany({});
  await Author.deleteMany({});

  const savedAuthors = await Author.create(authors);

  const booksWithIds = books.map((book) => {
    const author = savedAuthors.find((a) => a.name === book.author);
    if (!author) throw new Error(`No author named "${book.author}" in the seed data`);
    return { ...book, author: author._id };
  });
  const savedBooks = await Book.create(booksWithIds);

  console.log(`Seeded ${savedAuthors.length} authors and ${savedBooks.length} books`);
} catch (err) {
  console.error(`Seeding failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}