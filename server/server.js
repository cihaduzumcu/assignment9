import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Author } from './models/Author.js';
import { Book, GENRES } from './models/Book.js';
import { User } from './models/User.js';
import { requireAuth } from './middleware/auth.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const JWT_SECRET = process.env.JWT_SECRET ?? '';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

if (JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or shorter than 32 characters. See server/.env.example');
  process.exit(1);
}
const app = express();

app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count'] }));
app.use(express.json());

app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

function sendError(res, status, message, details) {
  return res.status(status).json({ error: message, details });
}

function isValidId(id) {
  return mongoose.isObjectIdOrHexString(id);
}

function pickFields(body, fields) {
  return Object.fromEntries(
    Object.entries(body ?? {}).filter(([key]) => fields.includes(key))
  );
}

function handleDbError(err, res) {
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return sendError(res, 400, 'Validation failed', details);
  }
  if (err.name === 'CastError') {
    return sendError(res, 400, `Invalid value for "${err.path}"`);
  }
  if (err.code === 11000) {
    return sendError(res, 409, 'A record with these values already exists');
  }
  throw err;
}

//Helpers for the list
const SORT_FIELDS = ['title', 'year', 'rating', 'createdAt'];
const LIST_PARAMS = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePositiveInt(text, max) {
  const number = Number(text);
  return /^\d+$/.test(text) && number >= 1 && number <= max ? number : null;
}

function parseListQuery(query) {
  for (const name of LIST_PARAMS) {
    if (Array.isArray(query[name])) {
      return { error: `Query parameter "${name}" must not be repeated` };
    }
  }

  const { genre, read, author, tag, q, sort = 'createdAt', order = 'asc' } = query;
  const filter = {};

  if (genre !== undefined) {
    if (!GENRES.includes(genre)) {
      return { error: `"genre" must be one of: ${GENRES.join(', ')}` };
    }
    filter.genre = genre;
  }

  if (read !== undefined) {
    if (read !== 'true' && read !== 'false') {
      return { error: '"read" must be "true" or "false"' };
    }
    filter.read = read === 'true';
  }

  if (author !== undefined) {
    if (!isValidId(author)) return { error: '"author" must be a valid author id' };
    filter.author = author;
  }

  if (tag !== undefined) {
    if (tag.trim() === '') return { error: '"tag" must not be empty' };
    filter.tags = tag.trim().toLowerCase();
  }

  if (q !== undefined && q.trim() !== '') {
    filter.title = { $regex: escapeRegExp(q.trim()), $options: 'i' };
  }

  if (!SORT_FIELDS.includes(sort)) {
    return { error: `"sort" must be one of: ${SORT_FIELDS.join(', ')}` };
  }
  if (order !== 'asc' && order !== 'desc') {
    return { error: '"order" must be "asc" or "desc"' };
  }

  const limit = parsePositiveInt(query.limit ?? '10', 50);
  if (limit === null) return { error: '"limit" must be an integer between 1 and 50' };

  const page = parsePositiveInt(query.page ?? '1', 1000000);
  if (page === null) return { error: '"page" must be a positive integer' };

  return { value: { filter, sort: { [sort]: order, _id: order }, limit, page } };
}

//Register and login
const BCRYPT_COST = 12;
const MIN_PASSWORD_CHARS = 8;
const MAX_PASSWORD_BYTES = 72;

function checkNewCredentials({ email, password }) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    return 'email and password are required and must be text';
  }
  if (password.length < MIN_PASSWORD_CHARS) {
    return `password must be at least ${MIN_PASSWORD_CHARS} characters`;
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    return `password must be at most ${MAX_PASSWORD_BYTES} bytes`;
  }
  return null;
}

app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body ?? {};
  const problem = checkNewCredentials({ email, password });
  if (problem) return sendError(res, 400, problem);

  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    const user = await User.create({ email, passwordHash });
    res.status(201).json(user);
  } catch (err) {
    handleDbError(err, res);
  }
});

function createToken(user) {
  return jwt.sign({ role: user.role }, JWT_SECRET, {
    subject: user.id,
    algorithm: 'HS256',
    expiresIn: JWT_EXPIRES_IN,
  });
}

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return sendError(res, 400, 'email and password are required and must be text');
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const passwordMatches = user && (await bcrypt.compare(password, user.passwordHash));
  if (!passwordMatches) {
    res.set('WWW-Authenticate', 'Bearer');
    return sendError(res, 401, 'Invalid email or password');
  }

  res.json({ token: createToken(user), user });
});

//Everything below needs a valid token
app.use('/api/me', requireAuth);

app.get('/api/me', (req, res) => {
  res.json(req.user);
});

const AUTHOR_FIELDS = ['name', 'born'];

app.get('/api/authors', async (req, res) => {
  const authors = await Author.find().sort({ name: 1 });
  res.json(authors);
});

app.get('/api/authors/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return sendError(res, 400, `"${id}" is not a valid id`);

  const author = await Author.findById(id);
  if (!author) return sendError(res, 404, `Author with id ${id} not found`);

  res.json(author);
});
app.post('/api/authors', async (req, res) => {
  try {
    const author = await new Author(pickFields(req.body, AUTHOR_FIELDS)).save();
    res.status(201).location(`/api/authors/${author.id}`).json(author);
  } catch (err) {
    handleDbError(err, res);
  }
});

app.get('/api/books', async (req, res) => {
  const { error, value } = parseListQuery(req.query);
  if (error) return sendError(res, 400, error);

  const { filter, sort, limit, page } = value;
  const [books, total] = await Promise.all([
    Book.find(filter)
      .collation({ locale: 'en', strength: 2 })
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('author', 'name'),
    Book.countDocuments(filter),
  ]);

  res.set('X-Total-Count', String(total)).json(books);
});

app.patch('/api/authors/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return sendError(res, 400, `"${id}" is not a valid id`);

  const author = await Author.findById(id);
  if (!author) return sendError(res, 404, `Author with id ${id} not found`);

  try {
    author.set(pickFields(req.body, AUTHOR_FIELDS));
    await author.save();
    res.json(author);
  } catch (err) {
    handleDbError(err, res);
  }
});

app.delete('/api/authors/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return sendError(res, 400, `"${id}" is not a valid id`);

  const author = await Author.findById(id);
  if (!author) return sendError(res, 404, `Author with id ${id} not found`);

  const hasBooks = await Book.exists({ author: id });
  if (hasBooks) {
    return sendError(res, 409, `${author.name} still has books and cannot be deleted`);
  }

  await author.deleteOne();
  res.status(204).end();
});

const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];

async function authorExists(id) {
  if (!isValidId(id)) return false;
  const found = await Author.exists({ _id: id });
  return found !== null;
}

app.get('/api/books/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return sendError(res, 400, `"${id}" is not a valid id`);

  const book = await Book.findById(id).populate('author', 'name');
  if (!book) return sendError(res, 404, `Book with id ${id} not found`);

  res.json(book);
});

app.post('/api/books', async (req, res) => {
  const fields = pickFields(req.body, BOOK_FIELDS);
  if (fields.author !== undefined && !(await authorExists(fields.author))) {
    return sendError(res, 400, '"author" must be the id of an existing author');
  }

  try {
    const book = await new Book(fields).save();
    await book.populate('author', 'name');
    res.status(201).location(`/api/books/${book.id}`).json(book);
  } catch (err) {
    handleDbError(err, res);
  }
});

app.delete('/api/books/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return sendError(res, 400, `"${id}" is not a valid id`);

  const book = await Book.findByIdAndDelete(id);
  if (!book) return sendError(res, 404, `Book with id ${id} not found`);

  res.status(204).end();
});

app.patch('/api/books/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return sendError(res, 400, `"${id}" is not a valid id`);

  const book = await Book.findById(id);
  if (!book) return sendError(res, 404, `Book with id ${id} not found`);

  const fields = pickFields(req.body, BOOK_FIELDS);
  if (fields.author !== undefined && !(await authorExists(fields.author))) {
    return sendError(res, 400, '"author" must be the id of an existing author');
  }

  try {
    book.set(fields);
    await book.save();
    await book.populate('author', 'name');
    res.json(book);
  } catch (err) {
    handleDbError(err, res);
  }
});

app.put('/api/books/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) return sendError(res, 400, `"${id}" is not a valid id`);

  const book = await Book.findById(id);
  if (!book) return sendError(res, 404, `Book with id ${id} not found`);

  const fields = pickFields(req.body, BOOK_FIELDS);
  if (fields.author !== undefined && !(await authorExists(fields.author))) {
    return sendError(res, 400, '"author" must be the id of an existing author');
  }

  try {
    const replacement = new Book(fields);
    await replacement.validate();
    for (const field of BOOK_FIELDS) {
      book.set(field, replacement[field]);
    }
    await book.save();
    await book.populate('author', 'name');
    res.json(book);
  } catch (err) {
    handleDbError(err, res);
  }
});

app.get('/api/stats', async (req, res) => {
  const [totals, genres] = await Promise.all([
    Book.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          read: { $sum: { $cond: ['$read', 1, 0] } },
          averageRating: { $avg: '$rating' },
        },
      },
    ]),
    Book.aggregate([
      { $group: { _id: '$genre', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const { total, read, averageRating } = totals[0] ?? { total: 0, read: 0, averageRating: null };

  res.json({
    total,
    read,
    unread: total - read,
    averageRating: averageRating === null ? null : Math.round(averageRating * 10) / 10,
    byGenre: Object.fromEntries(genres.map((g) => [g._id, g.count])),
  });
});

app.get('/api/crash', async () => {
  throw new Error('Deliberate crash for testing');
});

app.use('/api', (req, res) => {
  sendError(res, 404, 'Not found');
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Malformed JSON in request body');
  }

  console.error(err);
  sendError(res, 500, 'Something went wrong');
});

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  console.log('Connected to MongoDB');
    await Promise.all([Author.init(), Book.init(), User.init()]);
} catch (err) {
  console.error(`Could not connect to MongoDB: ${err.message}`);
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT} (allowed origin: ${CLIENT_ORIGIN})`);
});