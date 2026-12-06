import { t } from './i18n.js';

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '');
const TOKEN_KEY = 'stok_token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* penyimpanan browser tidak tersedia */
  }
}

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

/** Pemanggil REST API backend. Melempar Error berisi pesan yang siap ditampilkan. */
export async function api(path, { method = 'GET', body, params } = {}) {
  let url = BASE + path;
  if (params) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    });
    const s = qs.toString();
    if (s) url += '?' + s;
  }

  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = {};
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error(t('Koneksi bermasalah. Periksa internet kamu, lalu coba lagi.'));
  }

  if (res.status === 401 && path !== '/api/auth/login') onUnauthorized();
  // setiap perubahan data yang berhasil: kabari lonceng notifikasi supaya langsung diperbarui
  const changed = res.ok && method !== 'GET' && !path.startsWith('/api/auth/');
  if (changed) setTimeout(() => window.dispatchEvent(new Event('stok:changed')), 0);
  if (res.status === 204) return null;

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const fallback = res.status >= 500 ? 'Server sedang bermasalah, coba lagi sebentar.' : `Terjadi kesalahan (${res.status})`;
    const raw = (data && data.message) || fallback;
    const err = new Error(t(raw));
    err.raw = raw; // pesan asli dari server (bahasa Indonesia) untuk dicek di kode
    err.status = res.status;
    throw err;
  }
  return data;
}

/** Alamat foto barang: foto upload dilayani backend, foto katalog dari folder public frontend. */
export function imgSrc(url) {
  if (!url) return null;
  if (url.startsWith('/api/')) return BASE + url;
  return url;
}

/** Ambil file (mis. bukti foto) yang butuh login, lalu kembalikan alamat sementara untuk tag img. */
export async function apiBlobUrl(path) {
  const token = getToken();
  let res;
  try {
    res = await fetch(BASE + path, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  } catch {
    throw new Error(t('Koneksi bermasalah. Periksa internet kamu, lalu coba lagi.'));
  }
  if (!res.ok) throw new Error(t('Foto tidak bisa dimuat'));
  return URL.createObjectURL(await res.blob());
}
