const KEY = 'library.token';

// sessionStorage: closing the tab logs out, which suits a shared library desk.
export const token = {
  get: () => sessionStorage.getItem(KEY),
  set: (value) => sessionStorage.setItem(KEY, value),
  clear: () => sessionStorage.removeItem(KEY),
};

export class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function request(method, path, body) {
  const sent = token.get();
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(sent && { Authorization: `Bearer ${sent}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that it is running.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data;
  // An expired or revoked login returns to the login page.
  if (res.status === 401 && sent && sent === token.get()) {
    token.clear();
    window.dispatchEvent(new CustomEvent('session-ended', { detail: data?.message }));
  }
  throw new ApiError(res.status, data?.message || 'Cannot reach the server. Check that it is running.', data?.fields);
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  delete: (path) => request('DELETE', path),
};

/** Builds "?a=1&b=2", leaving out empty values. */
export function queryString(params) {
  const filled = Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false);
  return filled.length ? `?${new URLSearchParams(filled)}` : '';
}
