import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { MOVEMENT_TYPES, fmtDateTime, fmtNumber, todayWib } from '../format.js';
import Icon from '../components/Icon.jsx';
import MovementBadge from '../components/MovementBadge.jsx';
import ProductImage from '../components/ProductImage.jsx';

const PAGE_SIZE = 25;

export default function HistoryPage() {
  const { isAdmin } = useAuth();
  const [params] = useSearchParams();
  const [filters, setFilters] = useState({
    productId: params.get('productId') || '',
    type: '',
    userId: '',
    from: '',
    to: '',
  });
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api('/api/products', { params: { includeInactive: true } }).then(setProducts).catch(() => {});
    if (isAdmin) api('/api/users').then(setUsers).catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    setError('');
    api('/api/movements', { params: { ...filters, page, size: PAGE_SIZE } })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [filters, page]);

  const set = (k) => (e) => {
    setPage(0);
    setFilters({ ...filters, [k]: e.target.value });
  };

  function quickRange(days) {
    setPage(0);
    setFilters({ ...filters, from: todayWib(-days), to: todayWib() });
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const rows = await api('/api/movements/export', { params: filters });
      const header = ['Waktu', 'Kode', 'Nama barang', 'Jenis', 'Jumlah', 'Stok gudang setelah', 'Stok display setelah', 'Staff', 'Catatan'];
      const lines = rows.map((m) =>
        [
          fmtDateTime(m.createdAt),
          m.productSku,
          m.productName,
          MOVEMENT_TYPES[m.type]?.label || m.type,
          m.quantity,
          m.gudangAfter,
          m.displayAfter,
          m.userName,
          m.note || '',
        ]
          .map(csvCell)
          .join(';')
      );
      // BOM + pemisah titik koma supaya langsung rapi di Excel berbahasa Indonesia
      const csv = '﻿' + [header.join(';'), ...lines].join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `riwayat-stok-${todayWib()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Riwayat stok</h1>
          <p className="muted">Semua perubahan stok beserta siapa yang mencatat.</p>
        </div>
        <button className="btn" onClick={exportCsv} disabled={exporting}>
          <Icon name="download" size={18} /> {exporting ? 'Menyiapkan…' : 'Export Excel (CSV)'}
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card filters">
        <label className="field">
          <span>Barang</span>
          <select value={filters.productId} onChange={set('productId')}>
            <option value="">Semua barang</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Jenis</span>
          <select value={filters.type} onChange={set('type')}>
            <option value="">Semua jenis</option>
            {Object.entries(MOVEMENT_TYPES).map(([k, t]) => (
              <option key={k} value={k}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        {isAdmin && (
          <label className="field">
            <span>Staff</span>
            <select value={filters.userId} onChange={set('userId')}>
              <option value="">Semua staff</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span>Dari tanggal</span>
          <input type="date" value={filters.from} onChange={set('from')} />
        </label>
        <label className="field">
          <span>Sampai tanggal</span>
          <input type="date" value={filters.to} onChange={set('to')} />
        </label>
        <div className="quick">
          <button className="btn small ghost" onClick={() => quickRange(0)}>
            Hari ini
          </button>
          <button className="btn small ghost" onClick={() => quickRange(6)}>
            7 hari
          </button>
          <button className="btn small ghost" onClick={() => quickRange(29)}>
            30 hari
          </button>
          <button
            className="btn small ghost"
            onClick={() => {
              setPage(0);
              setFilters({ productId: '', type: '', userId: '', from: '', to: '' });
            }}
          >
            Reset
          </button>
        </div>
      </div>

      <div className="card flush">
        <ul className="m-list">
          {!data && <li className="muted center">Memuat…</li>}
          {data && data.items.length === 0 && <li className="muted center">Belum ada transaksi untuk filter ini.</li>}
          {data &&
            data.items.map((m) => (
              <li key={m.id}>
                <ProductImage url={m.productImageUrl} alt="" />
                <div className="m-main">
                  <div className="m-top">
                    <strong>{m.productName}</strong>
                    <span className="m-qty">{fmtNumber(m.quantity)} pcs</span>
                  </div>
                  <div className="m-top">
                    <MovementBadge type={m.type} />
                    <small className="muted">{fmtDateTime(m.createdAt)}</small>
                  </div>
                  <small className="muted block">
                    Oleh {m.userName}. Stok jadi gudang {fmtNumber(m.gudangAfter)}, display {fmtNumber(m.displayAfter)}
                  </small>
                  {m.note && <small className="m-note">{m.note}</small>}
                </div>
              </li>
            ))}
        </ul>
        <div className="table-wrap desktop-only">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Barang</th>
                <th>Jenis</th>
                <th className="num">Jumlah</th>
                <th className="num">Gudang</th>
                <th className="num">Display</th>
                <th>Staff</th>
                <th>Catatan</th>
              </tr>
            </thead>
            <tbody>
              {!data && (
                <tr>
                  <td colSpan={8} className="muted center">
                    Memuat…
                  </td>
                </tr>
              )}
              {data && data.items.length === 0 && (
                <tr>
                  <td colSpan={8} className="muted center">
                    Belum ada transaksi untuk filter ini.
                  </td>
                </tr>
              )}
              {data &&
                data.items.map((m) => (
                  <tr key={m.id}>
                    <td className="nowrap">{fmtDateTime(m.createdAt)}</td>
                    <td>
                      <div className="with-thumb">
                        <ProductImage url={m.productImageUrl} alt="" className="thumb sm" />
                        <div>
                          <strong>{m.productName}</strong>
                          <small className="muted block mono">{m.productSku}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <MovementBadge type={m.type} />
                    </td>
                    <td className="num">{fmtNumber(m.quantity)}</td>
                    <td className="num">{fmtNumber(m.gudangAfter)}</td>
                    <td className="num">{fmtNumber(m.displayAfter)}</td>
                    <td>{m.userName}</td>
                    <td className="note">{m.note || <span className="muted">-</span>}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {data && data.totalPages > 1 && (
          <div className="pager">
            <button className="btn small ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Sebelumnya
            </button>
            <span className="muted small">
              Halaman {page + 1} dari {data.totalPages} ({fmtNumber(data.totalItems)} transaksi)
            </span>
            <button className="btn small ghost" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>
              Berikutnya
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
