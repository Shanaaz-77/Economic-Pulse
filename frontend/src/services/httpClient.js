/**
 * Shared HTTP client for Economic Pulse backend APIs.
 * Uses HttpOnly session cookies (credentials: 'include') and double-submit CSRF header.
 */

export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code || `HTTP_${status}`;
    this.details = details;
  }
}

let memoryCsrfToken = null;

export function setMemoryCsrfToken(token) {
  memoryCsrfToken = token || null;
}

export function getCsrfTokenFromCookie() {
  if (typeof document === 'undefined') return memoryCsrfToken;
  const match = document.cookie.match(/(?:^|;\s*)ep_csrf=([^;]+)/);
  if (match && match[1]) {
    return decodeURIComponent(match[1]);
  }
  return memoryCsrfToken;
}

export async function apiRequest(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrfToken = getCsrfTokenFromCookie();
    if (csrfToken) {
      headers.set('X-CSRF-Token', csrfToken);
    }
  }

  const maxAttempts = method === 'GET' || method === 'HEAD' ? 2 : 1;
  let response = null;
  let lastNetworkErr = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      response = await fetch(url, {
        ...options,
        method,
        headers,
        credentials: 'include',
      });
      lastNetworkErr = null;
      break;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw err;
      }
      lastNetworkErr = err;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }

  if (lastNetworkErr || !response) {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the Economic Pulse API server (http://127.0.0.1:8000). Verify the backend server and Vite proxy are running, then retry.'
    );
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (!response.ok) {
    const errorObj = data?.error || {};
    const message =
      errorObj.message ||
      (typeof data?.detail === 'string' ? data.detail : null) ||
      `Request failed with status ${response.status}`;
    const code = errorObj.code || `HTTP_${response.status}`;
    throw new ApiError(response.status, code, message, errorObj.details || null);
  }

  if (data && typeof data === 'object' && data.csrf_token) {
    setMemoryCsrfToken(data.csrf_token);
  }

  return data;
}
