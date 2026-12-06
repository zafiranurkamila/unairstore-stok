export const MOVEMENT_TYPES = {
  MASUK: { label: 'Barang masuk', hint: 'Barang datang, masuk ke gudang', tone: 'in', admin: false },
  PINDAH_DISPLAY: { label: 'Pindah ke display', hint: 'Ambil dari gudang untuk dipajang', tone: 'move', admin: false },
  KEMBALI_GUDANG: { label: 'Kembali ke gudang', hint: 'Kembalikan barang display ke gudang', tone: 'move', admin: false },
  TERJUAL: { label: 'Terjual', hint: 'Barang display laku terjual', tone: 'out', admin: false },
  RUSAK_GUDANG: { label: 'Rusak di gudang', hint: 'Barang rusak atau hilang, stok gudang berkurang', tone: 'bad', admin: false },
  RUSAK_DISPLAY: { label: 'Rusak di display', hint: 'Barang rusak atau hilang, stok display berkurang', tone: 'bad', admin: false },
  STOK_OPNAME: { label: 'Stok opname', hint: 'Samakan dengan hasil hitung fisik', tone: 'adjust', admin: true },
  // dibuat otomatis oleh sistem setelah koreksi disetujui, tidak bisa dipilih di form Catat Stok
  PESANAN: { label: 'Pesanan keluar', hint: 'Barang diambil dari gudang untuk pesanan, mis. pesanan sivitas', tone: 'out', admin: false },
  TRANSFER_KELUAR: { label: 'Kirim ke toko lain', hint: 'Barang dari gudang toko ini dikirim ke gudang toko lain', tone: 'move', system: true },
  TRANSFER_MASUK: { label: 'Terima dari toko lain', hint: 'Barang kiriman toko lain masuk ke gudang', tone: 'in', system: true },
  KOREKSI: { label: 'Koreksi', hint: 'Perbaikan transaksi yang salah catat', tone: 'fix', admin: true, system: true },
};

/** Hitung stok setelah transaksi, untuk pratinjau di form. Mengembalikan null kalau stok tidak cukup. */
export function previewStock(type, gudang, display, qty, countGudang, countDisplay) {
  const q = Number(qty) || 0;
  switch (type) {
    case 'MASUK':
      return { gudang: gudang + q, display };
    case 'PINDAH_DISPLAY':
      return q > gudang ? null : { gudang: gudang - q, display: display + q };
    case 'KEMBALI_GUDANG':
      return q > display ? null : { gudang: gudang + q, display: display - q };
    case 'TERJUAL':
    case 'RUSAK_DISPLAY':
      return q > display ? null : { gudang, display: display - q };
    case 'RUSAK_GUDANG':
    case 'TRANSFER':
    case 'PESANAN':
      return q > gudang ? null : { gudang: gudang - q, display };
    case 'STOK_OPNAME':
      return { gudang: Number(countGudang) || 0, display: Number(countDisplay) || 0 };
    default:
      return { gudang, display };
  }
}

import { dateLocale } from './i18n.js';

const numberFmt = new Intl.NumberFormat('id-ID');
const rupiahFmt = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const dateTimeOpts = { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' };

export const fmtNumber = (n) => numberFmt.format(Number(n) || 0);
export const fmtRupiah = (n) => rupiahFmt.format(Number(n) || 0);
export const fmtDateTime = (s) => (s ? new Intl.DateTimeFormat(dateLocale(), dateTimeOpts).format(new Date(s)) : '-');

/** Tanggal hari ini (WIB) dalam format YYYY-MM-DD. */
export function todayWib(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);
}
