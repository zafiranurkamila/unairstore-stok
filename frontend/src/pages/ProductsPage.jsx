import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { fmtNumber, fmtRupiah } from '../format.js';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { FieldError, SubmitButton, clearError, hasErrors } from '../components/FormBits.jsx';
import { useToast } from '../toast.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const EMPTY = { sku: '', name: '', category: '', price: '', minStock: 5 };

export default function ProductsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [confirming, setConfirming] = useState(null); // barang yang mau diaktif/nonaktifkan

  const load = useCallback(() => {
    setLoading(true);
    api('/api/products', { params: { includeInactive: showInactive } })
      .then(setProducts)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [showInactive]);

  useEffect(load, [load]);

  const categories = useMemo(() => [...new Set(products.map((p) => p.category))].sort(), [products]);

  const filtered = products.filter((p) => {
    const q = query.trim().toLowerCase();
    if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) return false;
    if (category && p.category !== category) return false;
    if (onlyLow && !p.lowStock) return false;
    return true;
  });

  async function toggleActive(p) {
    try {
      await api(`/api/products/${p.id}/active`, { method: 'PATCH', body: { active: !p.active } });
      toast.success(p.active ? `"${p.name}" dinonaktifkan` : `"${p.name}" diaktifkan lagi`);
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Daftar barang</h1>
          <p className="muted">Stok terkini di gudang dan display.</p>
        </div>
        {isAdmin && (
          <button className="btn primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={18} /> Tambah barang
          </button>
        )}
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={18} />
          <input placeholder="Cari nama atau kode barang" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Kategori">
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} /> Stok menipis
        </label>
        {isAdmin && (
          <label className="check">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Tampilkan
            nonaktif
          </label>
        )}
      </div>

      <div className="card flush">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama barang</th>
                <th>Kategori</th>
                <th className="num">Harga</th>
                <th className="num">Gudang</th>
                <th className="num">Display</th>
                <th className="num">Total</th>
                <th>Status</th>
                <th aria-label="Aksi" />
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={9} className="muted center">
                    Memuat…
                  </td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="muted center">
                    {products.length === 0 ? 'Belum ada barang. Admin bisa menambahkan lewat tombol "Tambah barang".' : 'Tidak ada barang yang cocok.'}
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((p) => (
                  <tr key={p.id} className={p.active ? '' : 'inactive'}>
                    <td className="mono">{p.sku}</td>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td>{p.category}</td>
                    <td className="num">{fmtRupiah(p.price)}</td>
                    <td className="num">{fmtNumber(p.stockGudang)}</td>
                    <td className="num">{fmtNumber(p.stockDisplay)}</td>
                    <td className="num">
                      <strong>{fmtNumber(p.totalStock)}</strong>
                    </td>
                    <td>
                      {!p.active ? (
                        <span className="pill">Nonaktif</span>
                      ) : p.totalStock === 0 ? (
                        <span className="pill danger">Habis</span>
                      ) : p.lowStock ? (
                        <span className="pill warn">Menipis</span>
                      ) : (
                        <span className="pill ok">Aman</span>
                      )}
                    </td>
                    <td className="actions">
                      {p.active && (
                        <Link className="btn small" to={`/catat?productId=${p.id}`}>
                          Catat
                        </Link>
                      )}
                      <Link className="btn small ghost" to={`/riwayat?productId=${p.id}`}>
                        Riwayat
                      </Link>
                      {isAdmin && (
                        <>
                          <button className="btn small ghost" onClick={() => setEditing(p)}>
                            Edit
                          </button>
                          <button className="btn small ghost" onClick={() => setConfirming(p)}>
                            {p.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {confirming && (
        <ConfirmDialog
          title={confirming.active ? 'Nonaktifkan barang?' : 'Aktifkan lagi barang?'}
          message={
            confirming.active
              ? `"${confirming.name}" tidak akan muncul lagi di pilihan catat stok. Riwayat stoknya tetap tersimpan.`
              : `"${confirming.name}" akan muncul lagi di daftar barang dan pilihan catat stok.`
          }
          confirmText={confirming.active ? 'Ya, nonaktifkan' : 'Ya, aktifkan'}
          danger={confirming.active}
          onConfirm={() => toggleActive(confirming)}
          onClose={() => setConfirming(null)}
        />
      )}

      {editing && (
        <ProductForm
          product={editing === 'new' ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </>
  );
}

function validateProduct(form) {
  const e = {};
  const sku = form.sku.trim();
  if (!sku) e.sku = 'Kode barang wajib diisi';
  else if (!/^[A-Za-z0-9-]{2,40}$/.test(sku)) e.sku = 'Hanya huruf, angka, dan tanda strip (2–40 karakter)';
  if (!form.category.trim()) e.category = 'Kategori wajib diisi';
  if (!form.name.trim()) e.name = 'Nama barang wajib diisi';
  else if (form.name.trim().length < 3) e.name = 'Nama barang minimal 3 karakter';
  if (form.price === '' || form.price === null) e.price = 'Harga wajib diisi';
  else if (Number(form.price) < 0) e.price = 'Harga tidak boleh minus';
  if (form.minStock === '' || form.minStock === null) e.minStock = 'Batas stok wajib diisi';
  else if (Number(form.minStock) < 0 || !Number.isInteger(Number(form.minStock)))
    e.minStock = 'Harus bilangan bulat 0 atau lebih';
  return e;
}

function ProductForm({ product, categories, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(
    product
      ? { sku: product.sku, name: product.name, category: product.category, price: product.price, minStock: product.minStock }
      : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // validasi langsung saat mengetik
  const set = (k) => (e) => {
    const next = { ...form, [k]: e.target.value };
    setForm(next);
    setErrors((x) => ({ ...x, [k]: validateProduct(next)[k] }));
  };
  const cls = (k) => `field ${errors[k] ? 'invalid' : ''}`;

  async function submit(e) {
    e.preventDefault();
    setError('');
    const v = validateProduct(form);
    setErrors(v);
    if (hasErrors(v)) return;

    setSaving(true);
    const body = { ...form, price: Number(form.price) || 0, minStock: Number(form.minStock) || 0 };
    try {
      if (product) await api(`/api/products/${product.id}`, { method: 'PUT', body });
      else await api('/api/products', { method: 'POST', body });
      toast.success(product ? `Perubahan "${form.name.trim()}" disimpan` : `Barang "${form.name.trim()}" ditambahkan`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={product ? 'Edit barang' : 'Tambah barang'} onClose={onClose}>
      <form onSubmit={submit} className="form" noValidate>
        {error && <div className="alert error">{error}</div>}
        <div className="form-row">
          <label className={cls('sku')}>
            <span>Kode barang (SKU)</span>
            <input value={form.sku} onChange={set('sku')} placeholder="mis. APP-011" maxLength={40} />
            <FieldError msg={errors.sku} />
          </label>
          <label className={cls('category')}>
            <span>Kategori</span>
            <input value={form.category} onChange={set('category')} list="category-list" placeholder="mis. Apparel" maxLength={60} />
            <datalist id="category-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <FieldError msg={errors.category} />
          </label>
        </div>
        <label className={cls('name')}>
          <span>Nama barang</span>
          <input value={form.name} onChange={set('name')} placeholder="mis. T-Shirt Basic Navy" maxLength={150} />
          <FieldError msg={errors.name} />
        </label>
        <div className="form-row">
          <label className={cls('price')}>
            <span>Harga jual (Rp)</span>
            <input type="number" min="0" step="500" inputMode="numeric" value={form.price} onChange={set('price')} placeholder="mis. 150000" />
            <FieldError msg={errors.price} />
          </label>
          <label className={cls('minStock')}>
            <span>Batas stok menipis</span>
            <input type="number" min="0" inputMode="numeric" value={form.minStock} onChange={set('minStock')} />
            <FieldError msg={errors.minStock} />
          </label>
        </div>
        {!product && (
          <p className="muted small">
            Barang baru dimulai dengan stok 0. Setelah disimpan, catat stok awal lewat menu <strong>Catat Stok → Barang masuk</strong>.
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Batal
          </button>
          <SubmitButton loading={saving}>Simpan</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}
