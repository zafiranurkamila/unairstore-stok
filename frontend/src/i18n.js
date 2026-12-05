// Pilihan bahasa aplikasi: Indonesia (bawaan) dan Inggris.
// Teks ditulis dalam bahasa Indonesia lewat t('...'); terjemahan Inggris ada di i18n-en.js.
import { useEffect, useState } from 'react';
import { EN, EN_PATTERNS } from './i18n-en.js';

const KEY = 'stok_lang';
const listeners = new Set();

function readSaved() {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'id';
  } catch {
    return 'id';
  }
}

let lang = readSaved();
if (typeof document !== 'undefined') document.documentElement.lang = lang;

export const getLang = () => lang;

/** Locale untuk format tanggal. */
export const dateLocale = () => (lang === 'en' ? 'en-GB' : 'id-ID');

export function setLang(next) {
  lang = next === 'en' ? 'en' : 'id';
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* abaikan */
  }
  document.documentElement.lang = lang;
  listeners.forEach((fn) => fn(lang));
}

/** Terjemahkan teks. {nama} di dalam teks diganti dengan nilai dari vars. */
export function t(text, vars) {
  let out = text;
  if (lang === 'en') {
    if (EN[text] !== undefined) {
      out = EN[text];
    } else {
      // pesan dari server yang berisi nama/angka
      for (const [re, en] of EN_PATTERNS) {
        if (re.test(text)) {
          out = text.replace(re, en);
          break;
        }
      }
    }
  }
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
  return out;
}

/** Hook: komponen ikut berganti saat bahasa diubah. */
export function useLang() {
  const [value, setValue] = useState(lang);
  useEffect(() => {
    listeners.add(setValue);
    return () => listeners.delete(setValue);
  }, []);
  return value;
}
