const TOKEN_KEY = 'sr_class_token';
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (typeof token === 'string' && token.trim()) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function appendTimestampParam(rawUrl) {
  const hashIdx = rawUrl.indexOf('#');
  const base = hashIdx === -1 ? rawUrl : rawUrl.slice(0, hashIdx);
  const hash = hashIdx === -1 ? '' : rawUrl.slice(hashIdx);
  const separator = base.includes('?')
    ? base.endsWith('?') || base.endsWith('&')
      ? ''
      : '&'
    : '?';
  return `${base}${separator}t=${Date.now()}${hash}`;
}

export async function apiFetch(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const isGet = method === 'GET';
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(isGet
      ? {
          'Cache-Control': 'no-store',
          Pragma: 'no-cache',
        }
      : {}),
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const rawUrl =
    path.startsWith('http://') || path.startsWith('https://') ? path : `${API_BASE}${path}`;
  const url = isGet ? appendTimestampParam(rawUrl) : rawUrl;

  let res;
  try {
    res = await fetch(url, {
      ...options,
      method,
      headers,
      cache: isGet ? 'no-store' : options.cache || 'no-store',
      credentials: 'include',
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new Error('Cannot reach backend server. Make sure the backend is running.');
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!API_BASE && import.meta.env.PROD) {
      throw new Error('Backend API URL is not configured (set VITE_API_URL in Vercel).');
    }
    throw new Error('Backend server returned an unexpected response.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function formatOrdinalClass(cls) {
  const n = Number(cls);
  if (!n) return '';
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function formatOrdinalDay(day) {
  const d = Number(day);
  if (d >= 11 && d <= 13) return `${d}th`;
  switch (d % 10) {
    case 1:
      return `${d}st`;
    case 2:
      return `${d}nd`;
    case 3:
      return `${d}rd`;
    default:
      return `${d}th`;
  }
}

export function formatMonthLabel(monthKey) {
  if (!monthKey) return '';
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getCurrentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
