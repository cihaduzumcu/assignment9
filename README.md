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

## Testing evidence (curl)

All requests were sent from Git Bash to the running server, in this order, starting from the seed data.

### 1. 200 - list with two filters and a sort

```bash
curl -s --include "http://localhost:3000/api/books?genre=fiction&tag=classic&sort=year&order=desc"
```

```text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
X-Total-Count: 2
Content-Type: application/json; charset=utf-8
Content-Length: 554
ETag: W/"22a-9z5IVRGFlLTJOYiDzrwTQGfRfdo"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"id":"6b312505461f4f492955d35c","title":"Dune","author":{"id":"6b312505461f4f492955d355","name":"Frank Herbert"},"year":1965,"genre":"fiction","read":false,"rating":null,"tags":["space","classic"],"createdAt":"2026-12-27T14:47:33.534Z","updatedAt":"2026-12-27T14:47:33.534Z"},{"id":"6b312505461f4f492955d359","title":"1984","author":{"id":"6b312505461f4f492955d352","name":"George Orwell"},"year":1949,"genre":"fiction","read":true,"rating":4,"tags":["classic","dystopia"],"createdAt":"2026-12-27T14:47:33.534Z","updatedAt":"2026-12-27T14:47:33.534Z"}]
```

### 2. 200 - one book with its populated author

```bash
curl -s --include http://localhost:3000/api/books/6b312505461f4f492955d35c
```

```text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 276
ETag: W/"114-vs8NuZiyVAAEiaYfc98EL70ayR0"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"6b312505461f4f492955d35c","title":"Dune","author":{"id":"6b312505461f4f492955d355","name":"Frank Herbert"},"year":1965,"genre":"fiction","read":false,"rating":null,"tags":["space","classic"],"createdAt":"2026-12-27T14:47:33.534Z","updatedAt":"2026-12-27T14:47:33.534Z"}
```

### 3. 200 - statistics before a change

```bash
curl -s --include http://localhost:3000/api/stats
```

```text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 121
ETag: W/"79-fDZL+c+HJvMZ3slDojbO6Z9bKcY"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":6,"unread":2,"averageRating":4.2,"byGenre":{"fantasy":2,"fiction":2,"history":1,"other":2,"science":1}}
```

### 4. 201 - create a book

```bash
curl -s --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"Animal Farm","author":"6b312505461f4f492955d352","year":1945,"genre":"fiction","read":true,"rating":5,"tags":["Satire"]}'
```

```text
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Location: /api/books/6b312699618054dc28b8bbca
Content-Type: application/json; charset=utf-8
Content-Length: 270
ETag: W/"10e-i/6YhGJu7neid+kScM2y9eGYp5s"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"6b312699618054dc28b8bbca","title":"Animal Farm","author":{"id":"6b312505461f4f492955d352","name":"George Orwell"},"year":1945,"genre":"fiction","read":true,"rating":5,"tags":["satire"],"createdAt":"2026-12-27T14:54:17.500Z","updatedAt":"2026-12-27T14:54:17.500Z"}
```

### 5. 200 - statistics after the change

```bash
curl -s --include http://localhost:3000/api/stats
```

```text
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 121
ETag: W/"79-uS6Sd12zrJI32sOmqzErQmpw7hg"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":9,"read":7,"unread":2,"averageRating":4.3,"byGenre":{"fantasy":2,"fiction":3,"history":1,"other":2,"science":1}}
```

### 6. 400 - invalid body with details

```bash
curl -s --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":" ","year":3000,"genre":"poem"}'
```

```text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 213
ETag: W/"d5-1oGEsgFN2Nx/Y3gj9pnes4LwTKY"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["author is required","title is required","year must be a whole number and not in the future","genre must be one of: fiction, non-fiction, science, history, fantasy, other"]}
```

### 7. 400 - rating for a book that is not read

```bash
curl -s --include -X PATCH http://localhost:3000/api/books/6b312505461f4f492955d35c -H "Content-Type: application/json" -d '{"rating":4}'
```

```text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 84
ETag: W/"54-dmkuE/jrwkkwh58WNLgzObdOStE"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["rating is allowed only when read is true"]}
```

### 8. 400 - malformed id

```bash
curl -s --include http://localhost:3000/api/books/abc
```

```text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-2rMTynDX4FcbvXZy3WZaUny3pW8"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"\"abc\" is not a valid id"}
```

### 9. 404 - well-formed id that does not exist

```bash
curl -s --include http://localhost:3000/api/books/aaaaaaaaaaaaaaaaaaaaaaaa
```

```text
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-RxuOO8AgEtRcIRAf7RKAWsNdgRg"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id aaaaaaaaaaaaaaaaaaaaaaaa not found"}
```

### 10. 400 - author id that does not exist

```bash
curl -s --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"Test","author":"aaaaaaaaaaaaaaaaaaaaaaaa","year":2000}'
```

```text
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-zfUUKXnAPEfawOt/jlVesKu20go"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"\"author\" must be the id of an existing author"}
```

### 11. 409 - duplicate book, different letter case

```bash
curl -s --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"ANIMAL FARM","author":"6b312505461f4f492955d352","year":1945}'
```

```text
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-U5N6jK++59fV+OHV/tk2IbHs7BU"
Date: Sun, 27 Dec 2026 14:54:17 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A record with these values already exists"}
```

### 12. 409 - delete an author who still has books

```bash
curl -s --include -X DELETE http://localhost:3000/api/authors/6b312505461f4f492955d352
```

```text
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 63
ETag: W/"3f-6O6QLYQT9pVevrlA0PEGOLImzbs"
Date: Sun, 27 Dec 2026 14:54:18 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"George Orwell still has books and cannot be deleted"}
```

### 13. 204 - delete a book

```bash
curl -s --include -X DELETE http://localhost:3000/api/books/6b312699618054dc28b8bbca
```

```text
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Sun, 27 Dec 2026 14:54:18 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### 14. 404 - the same delete repeated

```bash
curl -s --include -X DELETE http://localhost:3000/api/books/6b312699618054dc28b8bbca
```

```text
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-zoLAQGy82AULnPhPNPgHplACKqY"
Date: Sun, 27 Dec 2026 14:54:18 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 6b312699618054dc28b8bbca not found"}
```

## mongosh evidence

The commands were run inside the MongoDB container.

### db.books.findOne()

```bash
docker compose exec -T mongo mongosh readinglist --quiet --eval "db.books.findOne()"
```

```text
{
  _id: ObjectId('6b312505461f4f492955d359'),
  title: '1984',
  author: ObjectId('6b312505461f4f492955d352'),
  year: 1949,
  genre: 'fiction',
  read: true,
  rating: 4,
  tags: [ 'classic', 'dystopia' ],
  createdAt: ISODate('2026-12-27T14:47:33.534Z'),
  updatedAt: ISODate('2026-12-27T14:47:33.534Z'),
  __v: 0
}
```

The book stores only the id of its author (a reference), but the tags themselves are inside the book (embedded).

### db.authors.findOne()

```bash
docker compose exec -T mongo mongosh readinglist --quiet --eval "db.authors.findOne()"
```

```text
{
  _id: ObjectId('6b312505461f4f492955d351'),
  name: 'J.R.R. Tolkien',
  born: 1892,
  createdAt: ISODate('2026-12-27T14:47:33.520Z'),
  updatedAt: ISODate('2026-12-27T14:47:33.520Z'),
  __v: 0
}
```

In the database the author has `_id` and `__v`. The API shows `id` and hides `__v`, because of the `toJSON` transform.

### db.books.getIndexes()

```bash
docker compose exec -T mongo mongosh readinglist --quiet --eval "db.books.getIndexes()"
```

```text
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { title: 1, author: 1 },
    name: 'title_1_author_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]
```

The second index, `title_1_author_1`, is my unique index. `strength: 2` makes it ignore upper and lower case.

## Reasoning questions

### 1. Persistence

I counted the books after each step. After restarting the server there were still 8 books, and after `docker compose down` and `up -d` there were 8 again. After `docker compose down -v` and `up -d` there were 0. The line `mongo-data:/data/db` in `compose.yaml` explains it: the volume is like an external disk. Replacing the computer (the container) does not touch the disk, so the data stays, but `-v` also removes the disk, and the new one is empty.

### 2. `unique`

When I created "Dune" a second time, I got a `MongoServerError` with code `11000`. The database looks whether the book already exists, and if it does, it gives this error. A validator only checks the values of the new book itself, so it cannot know about the other books; that is why `unique` is not a validator but an index in the database. My `handleDbError` function recognises the code `11000` and answers `409`.

### 3. Update validators

With `findByIdAndUpdate` and no options, the year 3000 was saved in the database. With `runValidators: true`, I got a `ValidationError` for the year 4000 and nothing was changed. Without the rules, a user could save wrong information in the database. That is why `PATCH` and `PUT` find the book, change it and call `save()`, which always checks the rules of the schema.

### 4. Not found vs invalid

A malformed id like `abc` is like a phone number with letters: there is no point in even calling it. My API answers `400` without asking the database. Without my check, Mongoose would throw a `CastError`, because it cannot convert the text to an ObjectId. A well-formed id that matches nothing is like a correct number that nobody uses: Mongoose searches for it and returns `null`, so my API answers `404` with a "not found" message.

### 5. Embedding vs referencing

The author is referenced, so if I have to correct an author's name, I change it in one place. If the name were written inside every book, I would have to change it in every book of that author, for example twice for Halil Cibran. The tags are embedded, because they are only short words and we always show them together with the book, so no extra query is needed. If every tag also had a color and a description, I would keep the tags in a separate collection like the authors: changing the color of `classic` would then be one change instead of three.

### 6. Integrity and `populate`

I removed my check and deleted George Orwell, who still had a book. After that, the API returned `"author": null` for "1984" and the client showed "Unknown author": MongoDB deleted the author without a warning, and the book still pointed to an id that no longer exists. `populate` takes the author ids stored in the books, looks up those authors and puts their data in place of the ids. It asks for all of them at once, so a list of ten books needs only two queries: one for the books and one for their authors.

### 7. Secrets and configuration

The connection string is in `server/.env`, in `server/.env.example`, and as a default value in `server.js` and `seed.js`. All of them are committed except `.env`, which is listed in `.gitignore`. A classmate copies `.env.example` to `.env` and writes their own address there, without editing any code. If `.env` contained a password and were on GitHub, other people could access the database too, which would be bad.

## Self-study notes

### Case-insensitive titles with a collation

A collation is a set of rules for comparing text. The unique index in `models/Book.js` uses `strength: 2`, so "Emma" and "EMMA" count as the same title. With `strength: 3` they would be different titles, and with `strength: 1` they would also be the same, but letters with accents would be ignored too, so "Ermiş" and "Ermis" would be the same book. I tested it by adding "ANIMAL FARM" after "Animal Farm" and got `409` (request 11). Source: [MongoDB - Collation](https://www.mongodb.com/docs/manual/reference/collation/)

### `lean()` and the `toJSON` transform

With `lean()`, Mongoose returns the plain data from the database, so our `toJSON` transform is not applied. In my test the normal result had `id`, but the `lean()` result had `_id` and `__v` instead. The client finds books by `book.id`, so using `lean()` in the API would break it. That is why I do not use it. Source: [Mongoose - Lean](https://mongoosejs.com/docs/tutorials/lean.html)

### Logging the queries of `populate`

`mongoose.set('debug', true)` prints every query that Mongoose sends. When I asked for up to ten books with `populate`, it printed two lines: one `books.find` and one `authors.find` with all author ids in `$in`. So `populate` asks for all authors at once and not one by one. Source: [Mongoose - set()](https://mongoosejs.com/docs/api/mongoose.html#Mongoose.prototype.set())

## Challenges

- **Blank page:** after I split the API module, the page was completely blank. Some lines of the old `request` function were left in `books.js`, and the browser reported "Illegal return statement". Deleting these lines fixed it. Next time I will open the browser console first, because it shows which file has the error.
- **Empty curl output:** the first curl outputs for this README were empty, because the server was not running. After starting the server and sending the requests again, the outputs were complete. If curl returns nothing again, I will first check whether the server is running.
