const BASE_URL = import.meta.env.VITE_API_URL;

export async function send(path, { method = 'GET', body, signal } = {}) {
  if (!BASE_URL) {
    throw new Error('VITE_API_URL is not set. Copy client/.env.example to client/.env');
  }

  const options = { method, signal, headers: {} };

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${BASE_URL}${path}`, options);

  if (response.status === 204) return { data: null, headers: response.headers };

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.error ?? `Request failed with status ${response.status}`);
    error.details = data?.details ?? [];
    throw error;
  }

  return { data, headers: response.headers };
}

export async function request(path, options) {
  const { data } = await send(path, options);
  return data;
}