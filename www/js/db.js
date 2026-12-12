// MongoDB REST API Storage Adapter & Auth Client untuk AkademikKu
const API_BASE = 'https://akademikku-api.vercel.app/api';
const NOTIF_LOG_KEY = 'akademikku_notified_logs';
const AUTH_TOKEN_KEY = 'akademikku_auth_token';
const AUTH_USER_KEY = 'akademikku_auth_user';

export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || '';
}

export function getAuthUser() {
  return localStorage.getItem(AUTH_USER_KEY) || '';
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
}

function authHeaders(extra = {}) {
  const token = getAuthToken();
  return token
    ? { ...extra, Authorization: `Bearer ${token}` }
    : { ...extra };
}

function handleUnauthorized(res) {
  if (res.status === 401) {
    clearAuthSession();
    window.dispatchEvent(new Event('akademikku:unauthorized'));
    throw new Error('Sesi berakhir, silakan login kembali.');
  }
}

export async function loginAccount(username, password) {
  const res = await fetch(`${API_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Username atau password salah.');
  }
  localStorage.setItem(AUTH_TOKEN_KEY, data.token);
  localStorage.setItem(AUTH_USER_KEY, data.username || username);
  return data;
}

export async function verifyAuthSession() {
  const token = getAuthToken();
  if (!token) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: authHeaders()
    });
    if (!res.ok) {
      clearAuthSession();
      return false;
    }
    return true;
  } catch {
    // Jika offline sementara saat membuka APK, tetap izinkan sesi lokal yang tersimpan
    return true;
  }
}

function getLocalNotifLogs() {
  try {
    return JSON.parse(localStorage.getItem(NOTIF_LOG_KEY) || '{}');
  } catch {
    return {};
  }
}

export async function getAll(storeName) {
  if (storeName === 'notified_logs') {
    return Object.values(getLocalNotifLogs());
  }
  const res = await fetch(`${API_BASE}/${storeName}`);
  if (!res.ok) throw new Error(`Gagal memuat ${storeName}`);
  return res.json();
}

export async function getByKey(storeName, key) {
  if (storeName === 'notified_logs') {
    const logs = getLocalNotifLogs();
    return logs[key] || null;
  }
  const all = await getAll(storeName);
  return all.find((item) => item.id === key) || null;
}

export async function putItem(storeName, item) {
  if (storeName === 'notified_logs') {
    const logs = getLocalNotifLogs();
    logs[item.key] = item;
    localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify(logs));
    return item;
  }
  const res = await fetch(`${API_BASE}/${storeName}`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(item)
  });
  handleUnauthorized(res);
  if (!res.ok) throw new Error(`Gagal menyimpan ke ${storeName}`);
  return res.json();
}

export async function deleteItem(storeName, key) {
  if (storeName === 'notified_logs') {
    const logs = getLocalNotifLogs();
    delete logs[key];
    localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify(logs));
    return true;
  }
  const res = await fetch(`${API_BASE}/${storeName}/${encodeURIComponent(key)}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  handleUnauthorized(res);
  if (!res.ok) throw new Error(`Gagal menghapus item dari ${storeName}`);
  return true;
}

export async function clearAllUserData() {
  localStorage.removeItem(NOTIF_LOG_KEY);
  const res = await fetch(`${API_BASE}/reset/all`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  handleUnauthorized(res);
  if (!res.ok) throw new Error('Gagal menghapus semua data.');
}

export async function exportDatabaseJSON() {
  const [schedules, overrides, tasks, notes] = await Promise.all([
    getAll('schedules'),
    getAll('overrides'),
    getAll('tasks'),
    getAll('notes')
  ]);
  return {
    app: 'AkademikKu',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: { schedules, overrides, tasks, notes }
  };
}

export async function importDatabaseJSON(payload) {
  if (!payload?.data) throw new Error('Format file JSON tidak valid.');
  const res = await fetch(`${API_BASE}/import/bulk`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload.data)
  });
  handleUnauthorized(res);
  if (!res.ok) throw new Error('Gagal mengimpor data ke MongoDB.');
  localStorage.removeItem(NOTIF_LOG_KEY);
  return res.json();
}