import { useEffect, useState } from 'react';
import { getBooks, getStats, createBook, replaceBook, updateBook, deleteBook } from './api/books.js';
import { getAuthors, createAuthor, deleteAuthor } from './api/authors.js';
import AuthorPanel from './components/AuthorPanel.jsx';
import BookControls from './components/BookControls.jsx';
import BookList from './components/BookList.jsx';
import BookForm from './components/BookForm.jsx';
import Pagination from './components/Pagination.jsx';
import StatsPanel from './components/StatsPanel.jsx';

const INITIAL_FILTERS = { q: '', genre: '', read: '', author: '', sort: '', order: 'asc' };
const PAGE_SIZE = 5;

export default function App() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(null);

  const [authors, setAuthors] = useState([]);
  const [authorsError, setAuthorsError] = useState(null);

  const [editingBook, setEditingBook] = useState(null);

  // Increased after every confirmed change, so that all data is requested again.
  const [reloadKey, setReloadKey] = useState(0);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getBooks({ ...filters, page, limit: PAGE_SIZE }, controller.signal);
        if (data.books.length === 0 && page > 1) {
          // The last book of this page is gone: go back instead of showing an empty page.
          setPage(page - 1);
          return;
        }
        setBooks(data.books);
        setTotal(data.total);
        setLoading(false);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message);
        setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [filters, page, reloadKey]);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const data = await getStats(controller.signal);
        setStats(data);
        setStatsError(null);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setStatsError(err.message);
      }
    }

    load();
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const data = await getAuthors(controller.signal);
        setAuthors(data);
        setAuthorsError(null);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setAuthorsError(err.message);
      }
    }

    load();
    return () => controller.abort();
  }, [reloadKey]);

  function reload() {
    setReloadKey((key) => key + 1);
  }

  function handleFiltersChange(newFilters) {
    setFilters(newFilters);
    setPage(1);
  }

  async function handleCreate(book) {
    await createBook(book);
    reload();
  }

  async function handleReplace(book) {
    await replaceBook(editingBook.id, book);
    setEditingBook(null);
    reload();
  }

  async function handleUpdate(id, changes) {
    await updateBook(id, changes);
    reload();
  }

  async function handleDelete(id) {
    await deleteBook(id);
    if (editingBook?.id === id) setEditingBook(null);
    reload();
  }

  async function handleCreateAuthor(author) {
    await createAuthor(author);
    reload();
  }

  async function handleDeleteAuthor(id) {
    await deleteAuthor(id);
    if (filters.author === id) handleFiltersChange({ ...filters, author: '' });
    reload();
  }

  return (
    <main className="app">
      <h1>Reading List</h1>

      <StatsPanel stats={stats} error={statsError} />

      {authorsError && <p className="error">Could not load authors: {authorsError}</p>}
      <AuthorPanel authors={authors} onCreate={handleCreateAuthor} onDelete={handleDeleteAuthor} />

      {editingBook ? (
        <BookForm
          key={editingBook.id}
          initialBook={editingBook}
          authors={authors}
          onSubmit={handleReplace}
          onCancel={() => setEditingBook(null)}
        />
      ) : (
        <BookForm authors={authors} onSubmit={handleCreate} />
      )}

      <h2>Books ({total})</h2>
      <BookControls filters={filters} authors={authors} onChange={handleFiltersChange} />
      <BookList
        books={books}
        loading={loading}
        error={error}
        onEdit={setEditingBook}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
      />
      <Pagination page={page} pageCount={pageCount} onChange={setPage} />
    </main>
  );
}