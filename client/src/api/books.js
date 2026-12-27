import { request } from './request.js';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];



export function getBooks(filters = {}, signal) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== null && value !== undefined) {
      params.set(key, value);
    }
  }
  const query = params.toString();
  return request(`/books${query ? `?${query}` : ''}`, { signal });
}

export function getBook(id, signal) {
  return request(`/books/${encodeURIComponent(id)}`, { signal });
}

export function createBook(book) {
  return request('/books', { method: 'POST', body: book });
}

export function replaceBook(id, book) {
  return request(`/books/${encodeURIComponent(id)}`, { method: 'PUT', body: book });
}

export function updateBook(id, changes) {
  return request(`/books/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });
}

export function deleteBook(id) {
  return request(`/books/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getStats(signal) {
  return request('/stats', { signal });
}