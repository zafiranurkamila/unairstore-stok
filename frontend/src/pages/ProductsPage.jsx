import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, imgSrc } from '../api.js';
import { useAuth } from '../auth.jsx';
import { fmtNumber, fmtRupiah } from '../format.js';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { FieldError, SubmitButton, hasErrors } from '../components/FormBits.jsx';
import { useToast } from '../toast.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ExportButtons from '../components/ExportButtons.jsx';

function useIsPhone() {
  const query = '(max-width: 760px)';
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return match;
}

const EMPTY = { sku: '', name: '', category: '', price: '', minStock: 5 };

const STATUS = [
  { key: '', label: 'Semua status' },
  { key: 'aman', label: 'Stok aman' },
  { key: 'menipis', label: 'Menipis' },
  { key: 'habis', label: 'Habis' },
];

function statusOf(p) {
  if (p.totalStock === 0) return 'habis';
  if (p.lowStock) return 'menipis';
  return 'aman';
}

function StatusPill({ p }) {
  if (!p.active) return <span className="pill">Nonaktif</span>;
  const s = statusOf(p);
  if (s === 'habis') return <span className="pill danger">Habis</span>;
  if (s === 'menipis') return <span className="pill warn">Menipis</span>;
  return <span className="pill ok">Aman</span>;
}

export default function ProductsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState(searchParams.get('status') || '');
  useEffect(() => {
    const s = searchParams.get('status');
    if (s) {
      setStatus(s);
      setCategory('');
      setQuery('');
      setSearchParams({}, { replace: true }); // filter dari notifikasi cukup dipakai sekali
    }
  }, [searchParams, setSearchParams]);
  const [showInactive, setShowInactive] = useState(false);
  const [view, setView] = useState(() => localStorage.getItem('stok_view') || 'grid');
  const [filterOpen, setFilterOpen] = useState(false);
  const isPhone = useIsPhone();
  const shownView = isPhone ? 'grid' : view;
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

  function changeView(v) {
    setView(v);
    try {
      localStorage.setItem('stok_view', v);
    } catch {
      /* abaikan */
    }
  }

  const categories = useMemo(() => {
    const counts = {};
    products.forEach((p) => (counts[p.category] = (counts[p.category] || 0) + 1));
    return Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0]));
  }, [products]);

  const statusCounts = useMemo(() => {
    const c = { '': products.length, aman: 0, menipis: 0, habis: 0 };
    products.forEach((p) => c[statusOf(p)]++);
    return c;
  }, [products]);

  const q = query.trim().toLowerCase();
  const filtered = products.filter((p) => {
    if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) return false;
    if (category && p.category !== category) return false;
    if (status && statusOf(p) !== status) return false;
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

  const activeFilters = (category ? 1 : 0) + (status ? 1 : 0);

  function clearFilters() {
    setCategory('');
    setStatus('');
    setQuery('');
  }

  async function runExport(format) {
    const parts = [];
    if (category) parts.push(`kategori ${category}`);
    if (status) parts.push(`status ${STATUS.find((s) => s.key === status).label.toLowerCase()}`);
    if (q) parts.push(`pencarian "${query.trim()}"`);
    const { exportStock } = await import('../reports.js');
    await exportStock(filtered, format, parts.join(', '));
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Daftar barang</h1>
          <p className="muted">Stok terkini di gudang dan display.</p>
        </div>
        <div className="head-actions">
          <ExportButtons run={runExport} disabled={loading || filtered.length === 0} />
          {isAdmin && (
            <button className="btn primary" onClick={() => setEditing('new')}>
              <Icon name="plus" size={18} /> Tambah barang
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="catalog">
        <aside className={`card filter-panel ${filterOpen ? 'open' : ''}`}>
          <div className="filter-group">
            <h3>Kategori</h3>
            <button className={`filter-opt ${category === '' ? 'active' : ''}`} onClick={() => setCategory('')}>
              Semua kategori <span className="count">{products.length}</span>
            </button>
            {categories.map(([c, n]) => (
              <button key={c} className={`filter-opt ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
                {c} <span className="count">{n}</span>
              </button>
            ))}
          </div>
          <div className="filter-group">
            <h3>Status stok</h3>
            {STATUS.map((s) => (
              <button key={s.key} className={`filter-opt ${status === s.key ? 'active' : ''}`} onClick={() => setStatus(s.key)}>
                {s.label} <span className="count">{statusCounts[s.key]}</span>
              </button>
            ))}
          </div>
          {isAdmin && (
            <div className="filter-group">
              <label className="check">
                <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
                Tampilkan nonaktif
              </label>
            </div>
          )}
        </aside>

        <section>
          <div className="catalog-bar">
            <label className="search">
              <Icon name="search" size={18} />
              <input placeholder="Cari nama atau kode barang" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <button className="btn filter-toggle" onClick={() => setFilterOpen((o) => !o)}>
              <Icon name="filter" size={16} /> Filter{activeFilters > 0 && ` (${activeFilters})`}
            </button>
            <div className="view-toggle" role="group" aria-label="Tampilan">
              <button className={view === 'grid' ? 'on' : ''} onClick={() => changeView('grid')} aria-label="Tampilan kartu" title="Kartu">
                <Icon name="grid" size={18} />
              </button>
              <button className={view === 'list' ? 'on' : ''} onClick={() => changeView('list')} aria-label="Tampilan tabel" title="Tabel">
                <Icon name="rows" size={18} />
              </button>
            </div>
          </div>
          <div className="catalog-bar">
            <span className="result">
              Menampilkan <strong>{filtered.length}</strong> dari {products.length} barang
            </span>
            {category && (
              <button className="filter-chip" onClick={() => setCategory('')} aria-label={`Hapus filter kategori ${category}`}>
                {category} <Icon name="x" size={14} />
              </button>
            )}
            {status && (
              <button className="filter-chip" onClick={() => setStatus('')} aria-label="Hapus filter status">
                {STATUS.find((s) => s.key === status)?.label} <Icon name="x" size={14} />
              </button>
            )}
            {(activeFilters > 0 || q) && (
              <button className="btn small ghost" onClick={clearFilters}>
                Hapus filter
              </button>
            )}
          </div>

          {loading ? (
            <div className="card loading-block">
              <span className="spinner" /> Memuat barang…
            </div>
          ) : filtered.length === 0 ? (
            <div className="card empty">
              {products.length === 0 ? (
                'Belum ada barang. Admin bisa menambahkan lewat tombol "Tambah barang".'
              ) : (
                <>
                  <p>
                    {status && !category && !q
                      ? `Tidak ada barang dengan status ${STATUS.find((s) => s.key === status)?.label.toLowerCase()}.`
                      : 'Tidak ada barang yang cocok dengan filter ini.'}
                  </p>
                  <button className="btn" onClick={clearFilters}>
                    Tampilkan semua barang
                  </button>
                </>
              )}
            </div>
          ) : shownView === 'grid' ? (
            <div className="product-grid">
              {filtered.map((p) => (
                <article key={p.id} className={`product-card ${p.active ? '' : 'inactive'}`}>
                  <div className="product-img">
                    <ProductImage url={p.imageUrl} alt={p.name} className="cover" />
                    <StatusPill p={p} />
                    <span className="cat">{p.category}</span>
                  </div>
                  <div className="product-body">
                    <h3 title={p.name}>{p.name}</h3>
                    <div className="product-meta">
                      <span className="price">{fmtRupiah(p.price)}</span>
                      <small className="muted mono">{p.sku}</small>
                    </div>
                    <div className="stock-split">
                      <div>
                        <small>Gudang</small>
                        <strong>{fmtNumber(p.stockGudang)}</strong>
                      </div>
                      <div>
                        <small>Display</small>
                        <strong>{fmtNumber(p.stockDisplay)}</strong>
                      </div>
                    </div>
                    <div className="product-actions">
                      {p.active && (
                        <Link className="btn small primary" to={`/catat?productId=${p.id}`}>
                          Catat
                        </Link>
                      )}
                      <Link className="btn small" to={`/riwayat?productId=${p.id}`}>
                        Riwayat
                      </Link>
                      {isAdmin && (
                        <button className="btn small icon" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} title="Edit">
                          <Icon name="edit" size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="card flush">
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Barang</th>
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
                    {filtered.map((p) => (
                      <tr key={p.id} className={p.active ? '' : 'inactive'}>
                        <td>
                          <div className="with-thumb">
                            <ProductImage url={p.imageUrl} alt="" />
                            <div>
                              <strong>{p.name}</strong>
                              <small className="muted block mono">{p.sku}</small>
                            </div>
                          </div>
                        </td>
                        <td>{p.category}</td>
                        <td className="num">{fmtRupiah(p.price)}</td>
                        <td className="num">{fmtNumber(p.stockGudang)}</td>
                        <td className="num">{fmtNumber(p.stockDisplay)}</td>
                        <td className="num">
                          <strong>{fmtNumber(p.totalStock)}</strong>
                        </td>
                        <td>
                          <StatusPill p={p} />
                        </td>
                        <td className="actions">
                          {p.active && (
                            <Link className="btn small primary" to={`/catat?productId=${p.id}`}>
                              Catat
                            </Link>
                          )}
                          <Link className="btn small" to={`/riwayat?productId=${p.id}`}>
                            Riwayat
                          </Link>
                          {isAdmin && (
                            <button className="btn small" onClick={() => setEditing(p)}>
                              Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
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
          categories={categories.map(([c]) => c)}
          onClose={() => setEditing(null)}
          onToggleActive={(p) => {
            setEditing(null);
            setConfirming(p);
          }}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </>
  );
}

/** Kecilkan foto di browser (maks 800px, JPEG) supaya upload cepat dan hemat database. */
function shrinkImage(file, max = 800) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Foto gagal diproses'))), 'image/jpeg', 0.85);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('File ini bukan foto yang bisa dibaca'));
    };
    img.src = url;
  });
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

function ProductForm({ product, categories, onClose, onSaved, onToggleActive }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [photo, setPhoto] = useState(null); // { blob, preview }
  const [photoError, setPhotoError] = useState('');

  async function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    if (!file.type.startsWith('image/')) {
      setPhotoError('Pilih file foto (JPG atau PNG)');
      return;
    }
    try {
      const blob = await shrinkImage(file);
      if (photo) URL.revokeObjectURL(photo.preview);
      setPhoto({ blob, preview: URL.createObjectURL(blob) });
    } catch (err) {
      setPhotoError(err.message);
    }
  }

  const currentPhoto = photo ? photo.preview : imgSrc(product?.imageUrl);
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
      const saved = product
        ? await api(`/api/products/${product.id}`, { method: 'PUT', body })
        : await api('/api/products', { method: 'POST', body });
      if (photo) {
        const fd = new FormData();
        fd.append('file', photo.blob, `${saved.sku}.jpg`);
        try {
          await api(`/api/products/${saved.id}/image`, { method: 'POST', body: fd });
        } catch (err) {
          toast.error(`Data tersimpan, tapi foto gagal diupload: ${err.message}`);
        }
      }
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
        <div className="field">
          <span className="label">Foto barang</span>
          <div className="image-field">
            {currentPhoto ? (
              <img className="preview-img" src={currentPhoto} alt="Foto barang" />
            ) : (
              <span className="preview-img thumb-empty">
                <Icon name="image" size={28} />
              </span>
            )}
            <div className="actions">
              <button type="button" className="btn small" onClick={() => fileRef.current?.click()}>
                <Icon name="image" size={16} /> {currentPhoto ? 'Ganti foto' : 'Pilih foto'}
              </button>
              <small className="hint">JPG/PNG, otomatis dikecilkan sebelum diupload.</small>
              {photoError && <FieldError msg={photoError} />}
            </div>
            <input ref={fileRef} className="file-input" type="file" accept="image/*" onChange={pickPhoto} />
          </div>
        </div>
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
            Barang baru dimulai dengan stok 0. Setelah disimpan, catat stok awal lewat menu <strong>Catat Stok</strong>, pilih <strong>Barang masuk</strong>.
          </p>
        )}
        <div className="form-actions">
          {product && (
            <button type="button" className="btn ghost" style={{ marginRight: 'auto' }} onClick={() => onToggleActive(product)}>
              {product.active ? 'Nonaktifkan barang' : 'Aktifkan barang'}
            </button>
          )}
          <button type="button" className="btn ghost" onClick={onClose}>
            Batal
          </button>
          <SubmitButton loading={saving}>Simpan</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}
