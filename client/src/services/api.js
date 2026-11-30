/**
 * Thin REST client for the HMS API. Uses the session cookie (credentials:
 * 'include'), unwraps the { success, data, meta } envelope and throws ApiError
 * with the server's error code/message/details on failure.
 */
const BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

let unauthorizedHandler = null;

/** Registered by the AuthProvider: called when the API reports 401 (expired session). */
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildUrl(path, query) {
  const url = new URL(BASE + path, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '' && value !== false) url.searchParams.set(key, value);
    });
  }
  return url.toString();
}

async function request(method, path, { body, query, signal } = {}) {
  const headers = { Accept: 'application/json' };
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(buildUrl(path, query), { method, headers, body: payload, credentials: 'include', signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check that the API is running and try again.');
  }

  const text = await res.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok || (json && json.success === false)) {
    const e = (json && json.error) || {};
    const error = new ApiError(res.status, e.code || 'HTTP_ERROR', e.message || `Request failed (${res.status})`, e.details);
    if (res.status === 401 && unauthorizedHandler && !path.startsWith('/auth/login')) unauthorizedHandler(error);
    throw error;
  }
  return json || { success: true, data: null };
}

function filenameFrom(disposition, fallback) {
  if (!disposition) return fallback;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (star) return decodeURIComponent(star[1]);
  const plain = /filename="?([^";]+)"?/i.exec(disposition);
  return plain ? plain[1] : fallback;
}

export const api = {
  get: (path, query, options = {}) => request('GET', path, { query, ...options }),
  post: (path, body) => request('POST', path, { body }),
  put: (path, body) => request('PUT', path, { body }),
  patch: (path, body) => request('PATCH', path, { body }),
  delete: (path) => request('DELETE', path),

  /** Downloads a protected file (e.g. patient document) using the session cookie. */
  async download(path, fallbackName = 'download') {
    const res = await fetch(buildUrl(path), { credentials: 'include' });
    if (!res.ok) {
      let message = 'Download failed.';
      try {
        message = (await res.json()).error.message || message;
      } catch {
        /* ignore */
      }
      throw new ApiError(res.status, 'DOWNLOAD_FAILED', message);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filenameFrom(res.headers.get('content-disposition'), fallbackName);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
