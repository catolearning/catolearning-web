import { ApiError } from './errors';

// Thin fetch wrapper around the API routes in src/app/api. Only a feature's
// services/ call it. Failed responses throw ApiError with the server's
// { message }.

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api';

type Query = Record<string, string | number | boolean | undefined>;

function buildUrl(path: string, query?: Query) {
  const url = new URL(`${BASE_URL}${path}`, typeof window === 'undefined' ? 'http://localhost' : window.location.origin);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined) url.searchParams.set(key, String(value));
  });
  return url.toString();
}

async function request<T>(method: string, path: string, { body, query, keepalive }: { body?: unknown; query?: Query; keepalive?: boolean } = {}): Promise<T> {
  // FormData (file uploads) sets its own multipart Content-Type.
  const isForm = body instanceof FormData;
  const res = await fetch(buildUrl(path, query), {
    method,
    credentials: 'include',
    // Lets a request finish after the tab closes (small bodies only).
    keepalive,
    headers: body === undefined || isForm ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new ApiError(res.status, payload?.message ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

// Raw bytes, for the in-player document viewer. Errors read like request()'s.
async function getBytes(path: string, headers?: Record<string, string>): Promise<ArrayBuffer> {
  const res = await fetch(buildUrl(path), { credentials: 'include', headers, cache: 'no-store' });
  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new ApiError(res.status, payload?.message ?? res.statusText);
  }
  return res.arrayBuffer();
}

// A form upload that reports progress (0-100), which fetch can't. Errors read like request()'s.
function upload<T>(path: string, form: FormData, onProgress: (percent: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', buildUrl(path));
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let payload: { message?: string } | null = null;
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300) resolve(payload as T);
      else reject(new ApiError(xhr.status, payload?.message ?? (xhr.status === 413 ? 'The file is too large' : xhr.statusText || 'Upload failed')));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Upload failed. Check your connection'));
    xhr.send(form);
  });
}

export const http = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  put: <T = void>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown, options?: { keepalive?: boolean }) => request<T>('PATCH', path, { body, ...options }),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
  getBytes,
  upload,
};
