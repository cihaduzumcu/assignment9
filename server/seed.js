import mongoose from 'mongoose';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';
import { User } from './models/User.js';
import { checkNewCredentials, hashPassword } from './credentials.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const SEED_PASSWORD = process.env.SEED_PASSWORD;

const ALI = 'ali@example.com';
const AYSE = 'ayse@example.com';

const users = [
  { email: ALI, role: 'user' },
  { email: AYSE, role: 'user' },
  { email: 'admin@example.com', role: 'admin' },
];

const authors = [
  { name: 'J.R.R. Tolkien', born: 1892 },
  { name: 'George Orwell', born: 1903 },
  { name: 'Stephen Hawking', born: 1942 },
  { name: 'Yuval Noah Harari', born: 1976 },
  { name: 'Frank Herbert', born: 1920 },
  { name: 'Patrick Rothfuss', born: 1973 },
  { name: 'Halil Cibran', born: 1883 },
];

const books = [
  { owner: ALI, title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 5, tags: ['classic', 'adventure'] },
  { owner: ALI, title: '1984', author: 'George Orwell', year: 1949, genre: 'fiction', read: true, rating: 4, tags: ['classic', 'dystopia'] },
  { owner: ALI, title: 'A Brief History of Time', author: 'Stephen Hawking', year: 1988, genre: 'science', tags: ['physics'] },
  { owner: ALI, title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history', read: true },
  { owner: ALI, title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', tags: ['space', 'classic'] },
  { owner: ALI, title: 'The Name of the Wind', author: 'Patrick Rothfuss', year: 2007, genre: 'fantasy', read: true, rating: 3 },
  { owner: AYSE, title: 'Ermiş', author: 'Halil Cibran', year: 1923, genre: 'other', read: true, rating: 5, tags: ['essay'] },
  { owner: AYSE, title: 'Deli', author: 'Halil Cibran', year: 1918, genre: 'other', read: true, rating: 4, tags: ['poem'] },
  { owner: AYSE, title: '1984', author: 'George Orwell', year: 1949, genre: 'fiction' },
];

const problem = checkNewCredentials({ email: ALI, password: SEED_PASSWORD });
if (problem) {
  console.error(`Set SEED_PASSWORD in server/.env first: ${problem}`);
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init(), User.init()]);

  await Book.deleteMany({});
  await Author.deleteMany({});
  await User.deleteMany({});

  const usersWithHashes = await Promise.all(
    users.map(async (user) => ({ ...user, passwordHash: await hashPassword(SEED_PASSWORD) }))
  );
  const savedUsers = await User.create(usersWithHashes);
  const savedAuthors = await Author.create(authors);

  const booksWithIds = books.map((book) => {
    const owner = savedUsers.find((u) => u.email === book.owner);
    const author = savedAuthors.find((a) => a.name === book.author);
    if (!owner) throw new Error(`No user "${book.owner}" in the seed data`);
    if (!author) throw new Error(`No author named "${book.author}" in the seed data`);
    return { ...book, owner: owner._id, author: author._id };
  });
  const savedBooks = await Book.create(booksWithIds);

  console.log(`Seeded ${savedUsers.length} users, ${savedAuthors.length} authors and ${savedBooks.length} books`);
} catch (err) {
  console.error(`Seeding failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}