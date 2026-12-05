const SESSION_KEY = 'startupsetu_demo_session';

let toastListener = null;

export function registerToastListener(fn) {
  toastListener = fn;
}

export function emitToast(type, message) {
  if (toastListener) {
    toastListener({ type, message });
  }
}

export function getDemoSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setDemoSession(session) {
  if (!session) {
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

export function clearDemoSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest(url, options = {}) {
  const session = getDemoSession();
  const headers = { ...(options.headers || {}) };

  if (session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    ...options,
    headers,
    body:
      options.body && !(options.body instanceof FormData) && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message = data?.error || `Request failed (${res.status})`;
    const code = data?.code || 'API_ERROR';
    if (!options.silent && [400, 401, 403, 409, 413, 415, 500].includes(res.status)) {
      emitToast('error', message);
    }
    throw new ApiError(res.status, code, message, data?.details || null);
  }

  return data;
}

export async function apiFileRequest(url) {
  const session = getDemoSession();
  const res = await fetch(url, {
    headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
  });
  if (!res.ok) {
    const data = (res.headers.get('content-type') || '').includes('application/json') ? await res.json() : null;
    const message = data?.error || `File request failed (${res.status})`;
    emitToast('error', message);
    throw new ApiError(res.status, data?.code || 'API_ERROR', message);
  }
  return res.blob();
}
