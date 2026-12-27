import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { Author } from './models/Author.js';
import { Book } from './models/Book.js';
import { getAllBooks, getBookById, isDuplicate, createBook, replaceBook, deleteBook } from './booksStore.js';
import { parseId, isPlainObject, validateBook, pickBookFields, validateListQuery } from './validate.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

const app = express();

app.use(cors({ origin: CLIENT_ORIGIN }));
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

function compareBooks(a, b, sort) {
  if (sort === 'title' || sort === 'author') {
    return a[sort].localeCompare(b[sort], undefined, { sensitivity: 'base' });
  }
  return a[sort] - b[sort];
}

function applyListOptions(books, options) {
  const { genre, read, q, sort, order, limit, page } = options;

  let result = books.filter((book) => {
    if (genre !== null && book.genre !== genre) return false;
    if (read !== null && book.read !== read) return false;
    if (
      q !== '' &&
      !book.title.toLowerCase().includes(q) &&
      !book.author.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const direction = order === 'desc' ? -1 : 1;
  result = [...result].sort((a, b) => {
    if (sort === 'rating') {
      // Books without a rating always go last, in both directions.
      if (a.rating === null && b.rating === null) return a.id - b.id;
      if (a.rating === null) return 1;
      if (b.rating === null) return -1;
    }
    const diff = compareBooks(a, b, sort);
    return diff !== 0 ? diff * direction : a.id - b.id;
  });

  const start = (page - 1) * limit;
  return result.slice(start, start + limit);
}

//routes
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
  const { error, value } = validateListQuery(req.query);
  if (error) return sendError(res, 400, error);

  const books = await getAllBooks();
  res.json(applyListOptions(books, value));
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
  await Promise.all([Author.init(), Book.init()]);
} catch (err) {
  console.error(`Could not connect to MongoDB: ${err.message}`);
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT} (allowed origin: ${CLIENT_ORIGIN})`);
});