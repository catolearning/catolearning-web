import { ApiError } from './errors';

// Thin fetch wrapper for the real backend. Nothing calls it yet — every
// service in src/services talks to the mock database for now. When the
// backend exists, swap a service's body for e.g. `http.get<Course[]>('/courses')`.

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api';

type Query = Record<string, string | number | boolean | undefined>;

function buildUrl(path: string, query?: Query) {
  const url = new URL(`${BASE_URL}${path}`, typeof window === 'undefined' ? 'http://localhost' : window.location.origin);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined) url.searchParams.set(key, String(value));
  });
  return url.toString();
}

async function request<T>(method: string, path: string, { body, query }: { body?: unknown; query?: Query } = {}): Promise<T> {
  const res = await fetch(buildUrl(path, query), {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new ApiError(res.status, payload?.message ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const http = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
};
