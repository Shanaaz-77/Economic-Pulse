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
  const timeoutMs = typeof options.timeoutMs === 'number' ? options.timeoutMs : 20000;
  let response = null;
  let lastNetworkErr = null;
  let timedOut = false;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = !options.signal ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const fetchOpts = { ...options };
      delete fetchOpts.timeoutMs;
      response = await fetch(url, {
        ...fetchOpts,
        method,
        headers,
        credentials: 'include',
        signal: options.signal || controller?.signal,
      });
      lastNetworkErr = null;
      timedOut = false;
      break;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        if (options.signal?.aborted) {
          throw err;
        }
        timedOut = true;
        lastNetworkErr = err;
      } else {
        timedOut = false;
        lastNetworkErr = err;
      }
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  if (lastNetworkErr || !response) {
    if (timedOut) {
      throw new ApiError(
        408,
        'REQUEST_TIMEOUT',
        'The Economic Pulse API request timed out while waiting for a response. Please retry.'
      );
    }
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
