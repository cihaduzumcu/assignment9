# Reading List

A full-stack reading list: an Express 5 REST API that stores books and authors in MongoDB with Mongoose, and a React client that uses it.

## Requirements

- Node.js (current LTS) and npm
- Docker Desktop
- Git Bash (or any Unix-like shell) for the `curl` commands

## Installation and running

### 1. Database

From the repository root:

```bash
docker compose up -d
```

MongoDB runs on `127.0.0.1:27017`. The data is kept in the named volume `mongo-data`.

### 2. Server

```bash
cd server
npm install
cp .env.example .env
npm run seed
npm run dev
```

The API runs on http://localhost:3000. `npm start` runs it without watching for changes. `npm run seed` empties both collections and inserts 7 authors and 8 books; it can be run repeatedly.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port of the API |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The only origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |

### 3. Client

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

The client runs on http://localhost:5173.

| Variable | Example | Meaning |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:3000/api` | Base URL of the API |

## File organization

```text
compose.yaml            MongoDB service
server/
  models/Author.js      Author schema and model
  models/Book.js        Book schema, validators and unique index
  models/toJSON.js      Shared toJSON transform (_id becomes id, no __v)
  server.js             Express app: middleware, helpers, routes, errors, startup
  seed.js               Fills the database with example data
  .env.example
client/src/
  api/request.js        Shared fetch helper
  api/books.js          Book and statistics requests
  api/authors.js        Author requests
  components/           Forms, list, filters, paging, authors, statistics, errors
  App.jsx               State, effects with AbortController, handlers
```

## API overview

| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /api/authors` | 200 | |
| `GET /api/authors/:id` | 200 | 400, 404 |
| `POST /api/authors` | 201 + `Location` | 400, 409 |
| `PATCH /api/authors/:id` | 200 | 400, 404, 409 |
| `DELETE /api/authors/:id` | 204 | 400, 404, 409 |
| `GET /api/books` | 200 + `X-Total-Count` | 400 |
| `GET /api/books/:id` | 200 | 400, 404 |
| `POST /api/books` | 201 + `Location` | 400, 409 |
| `PUT /api/books/:id` | 200 | 400, 404, 409 |
| `PATCH /api/books/:id` | 200 | 400, 404, 409 |
| `DELETE /api/books/:id` | 204 | 400, 404 |
| `GET /api/stats` | 200 | |

Query options for `GET /api/books`: `genre`, `read`, `author`, `tag`, `q` (title), `sort` (`title`, `year`, `rating`, `createdAt`), `order` (`asc`, `desc`), `limit` (1 to 50, default 10) and `page` (default 1).

**Books without a rating:** when sorting by `rating`, they come first with `order=asc` and last with `order=desc`, because MongoDB sorts `null` before every number.