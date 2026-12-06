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
import ScanDialog from '../components/ScanDialog.jsx';
import { findByCode } from '../scan.js';
import { t } from '../i18n.js';
import { shrinkImage } from '../image.js';
import { useStore } from '../store.jsx';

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

const EMPTY = { sku: '', name: '', category: '', price: '', minStock: 5, barcode: '' };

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

/** Barang ini ada di mana saja: daftar lokasi beserta jumlahnya. */
function StockLocations({ list, current }) {
  if (!list || list.length === 0) return <small className="muted locs-empty">{t('Belum ada stok di lokasi mana pun')}</small>;
  return (
    <div className="locs" aria-label={t('Lokasi stok')}>
      {list.map((l) => (
        <span
          key={l.storeId}
          className={`loc ${String(l.storeId) === String(current) ? 'here' : ''}`}
          title={t('Gudang {g}, display {d}', { g: l.stockGudang, d: l.stockDisplay })}
        >
          {l.storeName} <strong>{fmtNumber(l.stockGudang + l.stockDisplay)}</strong>
        </span>
      ))}
    </div>
  );
}

function StatusPill({ p }) {
  if (!p.active) return <span className="pill">{t('Nonaktif')}</span>;
  const s = statusOf(p);
  if (s === 'habis') return <span className="pill danger">{t('Habis')}</span>;
  if (s === 'menipis') return <span className="pill warn">{t('Menipis')}</span>;
  return <span className="pill ok">{t('Aman')}</span>;
}

export default function ProductsPage() {
  const { isAdmin } = useAuth();
  const { storeId, storeLabel } = useStore();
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
    const q = searchParams.get('q');
    if (s || q) {
      setStatus(s || '');
      setCategory('');
      setQuery(q || '');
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
  const [scanning, setScanning] = useState(false);
  const [locations, setLocations] = useState({}); // productId -> daftar lokasi yang punya stok

  const load = useCallback(() => {
    setLoading(true);
    api('/api/products', { params: { includeInactive: showInactive, storeId } })
      .then(setProducts)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [showInactive, storeId]);

  useEffect(load, [load]);

  useEffect(() => {
    api('/api/stores/stock')
      .then((rows) => {
        const map = {};
        rows.forEach((r) => (map[r.productId] = map[r.productId] || []).push(r));
        setLocations(map);
      })
      .catch(() => {});
  }, [products]);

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
    if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q) && !(p.barcode || '').toLowerCase().includes(q)) return false;
    if (category && p.category !== category) return false;
    if (status && statusOf(p) !== status) return false;
    return true;
  })
    // barang yang masih ada stoknya ditaruh paling atas
    .sort((a, b) => (b.totalStock > 0) - (a.totalStock > 0) || a.name.localeCompare(b.name));

  async function toggleActive(p) {
    try {
      await api(`/api/products/${p.id}/active`, { method: 'PATCH', body: { active: !p.active } });
      toast.success(p.active ? t('"{name}" dinonaktifkan', { name: p.name }) : t('"{name}" diaktifkan lagi', { name: p.name }));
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

  // scan di halaman Barang: langsung tampilkan barang yang cocok
  function handleScan(code) {
    const found = findByCode(products, code);
    if (!found) {
      toast.error(t('Kode {code} belum terdaftar di barang mana pun', { code: String(code).trim() }));
      return;
    }
    setScanning(false);
    setCategory('');
    setStatus('');
    setQuery(found.sku);
    toast.success(t('Barang ditemukan: {name}', { name: found.name }));
  }

  async function runExport(format) {
    const parts = [`${t('toko')} ${storeLabel}`];
    if (category) parts.push(`${t('kategori')} ${category}`);
    if (status) parts.push(`${t('status')} ${t(STATUS.find((s) => s.key === status).label).toLowerCase()}`);
    if (q) parts.push(`${t('pencarian')} "${query.trim()}"`);
    const { exportStock } = await import('../reports.js');
    await exportStock(filtered, format, parts.join(', '));
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('Daftar barang')}</h1>
          <p className="muted">{t('Stok terkini di gudang dan display, {store}.', { store: storeLabel })}</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => setScanning(true)}>
            <Icon name="scan" size={18} /> {t('Scan')}
          </button>
          <Link className="btn" to="/label">
            <Icon name="qr" size={18} /> {t('Label QR')}
          </Link>
          <ExportButtons run={runExport} disabled={loading || filtered.length === 0} />
          {isAdmin && (
            <button className="btn primary" onClick={() => setEditing('new')}>
              <Icon name="plus" size={18} /> {t('Tambah barang')}
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="catalog">
        <aside className={`card filter-panel ${filterOpen ? 'open' : ''}`}>
          <div className="filter-group">
            <h3>{t('Kategori')}</h3>
            <button className={`filter-opt ${category === '' ? 'active' : ''}`} onClick={() => setCategory('')}>
              {t('Semua kategori')} <span className="count">{products.length}</span>
            </button>
            {categories.map(([c, n]) => (
              <button key={c} className={`filter-opt ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
                {c} <span className="count">{n}</span>
              </button>
            ))}
          </div>
          <div className="filter-group">
            <h3>{t('Status stok')}</h3>
            {STATUS.map((s) => (
              <button key={s.key} className={`filter-opt ${status === s.key ? 'active' : ''}`} onClick={() => setStatus(s.key)}>
                {t(s.label)} <span className="count">{statusCounts[s.key]}</span>
              </button>
            ))}
          </div>
          {isAdmin && (
            <div className="filter-group">
              <label className="check">
                <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
                {t('Tampilkan nonaktif')}
              </label>
            </div>
          )}
        </aside>

        <section>
          <div className="catalog-bar">
            <label className="search">
              <Icon name="search" size={18} />
              <input
                placeholder={t('Cari nama atau kode barang')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && findByCode(products, query) && handleScan(query)}
              />
            </label>
            <button className="btn filter-toggle" onClick={() => setFilterOpen((o) => !o)}>
              <Icon name="filter" size={16} /> {t('Filter')}{activeFilters > 0 && ` (${activeFilters})`}
            </button>
            <div className="view-toggle" role="group" aria-label={t('Tampilan')}>
              <button className={view === 'grid' ? 'on' : ''} onClick={() => changeView('grid')} aria-label={t('Tampilan kartu')} title={t('Kartu')}>
                <Icon name="grid" size={18} />
              </button>
              <button className={view === 'list' ? 'on' : ''} onClick={() => changeView('list')} aria-label={t('Tampilan tabel')} title={t('Tabel')}>
                <Icon name="rows" size={18} />
              </button>
            </div>
          </div>
          <div className="catalog-bar">
            <span className="result">
              {t('Menampilkan')} <strong>{filtered.length}</strong> {t('dari {n} barang', { n: products.length })}
            </span>
            {category && (
              <button className="filter-chip" onClick={() => setCategory('')} aria-label={t('Hapus filter')}>
                {category} <Icon name="x" size={14} />
              </button>
            )}
            {status && (
              <button className="filter-chip" onClick={() => setStatus('')} aria-label={t('Hapus filter')}>
                {t(STATUS.find((s) => s.key === status)?.label)} <Icon name="x" size={14} />
              </button>
            )}
            {(activeFilters > 0 || q) && (
              <button className="btn small ghost" onClick={clearFilters}>
                {t('Hapus filter')}
              </button>
            )}
          </div>

          {loading ? (
            <div className="card loading-block">
              <span className="spinner" /> {t('Memuat barang…')}
            </div>
          ) : filtered.length === 0 ? (
            <div className="card empty">
              {products.length === 0 ? (
                t('Belum ada barang. Admin bisa menambahkan lewat tombol "Tambah barang".')
              ) : (
                <>
                  <p>
                    {status && !category && !q
                      ? t('Tidak ada barang dengan status {s}.', { s: t(STATUS.find((s) => s.key === status)?.label).toLowerCase() })
                      : t('Tidak ada barang yang cocok dengan filter ini.')}
                  </p>
                  <button className="btn" onClick={clearFilters}>
                    {t('Tampilkan semua barang')}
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
                        <small>{t('Gudang')}</small>
                        <strong>{fmtNumber(p.stockGudang)}</strong>
                      </div>
                      <div>
                        <small>{t('Display')}</small>
                        <strong>{fmtNumber(p.stockDisplay)}</strong>
                      </div>
                    </div>
                    <StockLocations list={locations[p.id]} current={storeId} />
                    <div className="product-actions">
                      {p.active && (
                        <Link className="btn small primary" to={`/catat?productId=${p.id}`}>
                          {t('Catat')}
                        </Link>
                      )}
                      <Link className="btn small" to={`/riwayat?productId=${p.id}`}>
                        {t('Riwayat')}
                      </Link>
                      {isAdmin && (
                        <button className="btn small icon" onClick={() => setEditing(p)} aria-label={`${t('Edit')} ${p.name}`} title={t('Edit')}>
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
                      <th>{t('Barang')}</th>
                      <th>{t('Kategori')}</th>
                      <th className="num">{t('Harga')}</th>
                      <th className="num">{t('Gudang')}</th>
                      <th className="num">{t('Display')}</th>
                      <th className="num">{t('Total')}</th>
                      <th>{t('Ada di')}</th>
                      <th>{t('Status')}</th>
                      <th aria-label={t('Aksi')} />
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
                          <StockLocations list={locations[p.id]} current={storeId} />
                        </td>
                        <td>
                          <StatusPill p={p} />
                        </td>
                        <td className="actions">
                          {p.active && (
                            <Link className="btn small primary" to={`/catat?productId=${p.id}`}>
                              {t('Catat')}
                            </Link>
                          )}
                          <Link className="btn small" to={`/riwayat?productId=${p.id}`}>
                            {t('Riwayat')}
                          </Link>
                          {isAdmin && (
                            <button className="btn small" onClick={() => setEditing(p)}>
                              {t('Edit')}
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
          title={confirming.active ? t('Nonaktifkan barang?') : t('Aktifkan lagi barang?')}
          message={
            confirming.active
              ? t('"{name}" tidak akan muncul lagi di pilihan catat stok. Riwayat stoknya tetap tersimpan.', { name: confirming.name })
              : t('"{name}" akan muncul lagi di daftar barang dan pilihan catat stok.', { name: confirming.name })
          }
          confirmText={confirming.active ? t('Ya, nonaktifkan') : t('Ya, aktifkan')}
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
      {scanning && <ScanDialog onResult={handleScan} onClose={() => setScanning(false)} />}
    </>
  );
}

/** Kecilkan foto di browser (maks 800px, JPEG) supaya upload cepat dan hemat database. */

function validateProduct(form) {
  const e = {};
  const sku = form.sku.trim();
  if (!sku) e.sku = t('Kode barang wajib diisi');
  else if (!/^[A-Za-z0-9-]{2,40}$/.test(sku)) e.sku = t('Hanya huruf, angka, dan tanda strip (2–40 karakter)');
  if (!form.category.trim()) e.category = t('Kategori wajib diisi');
  if (!form.name.trim()) e.name = t('Nama barang wajib diisi');
  else if (form.name.trim().length < 3) e.name = t('Nama barang minimal 3 karakter');
  if (form.price === '' || form.price === null) e.price = t('Harga wajib diisi');
  else if (Number(form.price) < 0) e.price = t('Harga tidak boleh minus');
  if (form.barcode && !/^[!-~]{1,64}$/.test(form.barcode.trim())) e.barcode = t('Barcode tidak boleh berisi spasi atau huruf khusus');
  if (form.minStock === '' || form.minStock === null) e.minStock = t('Batas stok wajib diisi');
  else if (Number(form.minStock) < 0 || !Number.isInteger(Number(form.minStock)))
    e.minStock = t('Harus bilangan bulat 0 atau lebih');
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
      setPhotoError(t('Pilih file foto (JPG atau PNG)'));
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
      ? { sku: product.sku, name: product.name, category: product.category, price: product.price, minStock: product.minStock, barcode: product.barcode || '' }
      : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [scanBarcode, setScanBarcode] = useState(false);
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
    const body = { ...form, price: Number(form.price) || 0, minStock: Number(form.minStock) || 0, barcode: form.barcode.trim() || null };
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
          toast.error(`${t('Data tersimpan, tapi foto gagal diupload:')} ${err.message}`);
        }
      }
      toast.success(product ? t('Perubahan "{name}" disimpan', { name: form.name.trim() }) : t('Barang "{name}" ditambahkan', { name: form.name.trim() }));
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={product ? t('Edit barang') : t('Tambah barang')} onClose={onClose}>
      <form onSubmit={submit} className="form" noValidate>
        {error && <div className="alert error">{error}</div>}
        <div className="field">
          <span className="label">{t('Foto barang')}</span>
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
                <Icon name="image" size={16} /> {currentPhoto ? t('Ganti foto') : t('Pilih foto')}
              </button>
              <small className="hint">{t('JPG/PNG, otomatis dikecilkan sebelum diupload.')}</small>
              {photoError && <FieldError msg={photoError} />}
            </div>
            <input ref={fileRef} className="file-input" type="file" accept="image/*" onChange={pickPhoto} />
          </div>
        </div>
        <div className="form-row">
          <label className={cls('sku')}>
            <span>{t('Kode barang (SKU)')}</span>
            <input value={form.sku} onChange={set('sku')} placeholder={t('mis. APP-011')} maxLength={40} />
            <FieldError msg={errors.sku} />
          </label>
          <label className={cls('category')}>
            <span>{t('Kategori')}</span>
            <input value={form.category} onChange={set('category')} list="category-list" placeholder={t('mis. Apparel')} maxLength={60} />
            <datalist id="category-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <FieldError msg={errors.category} />
          </label>
        </div>
        <label className={cls('name')}>
          <span>{t('Nama barang')}</span>
          <input value={form.name} onChange={set('name')} placeholder={t('mis. T-Shirt Basic Navy')} maxLength={150} />
          <FieldError msg={errors.name} />
        </label>
        <div className="form-row">
          <label className={cls('price')}>
            <span>{t('Harga jual (Rp)')}</span>
            <input type="number" min="0" step="500" inputMode="numeric" value={form.price} onChange={set('price')} placeholder={t('mis. 150000')} />
            <FieldError msg={errors.price} />
          </label>
          <label className={cls('minStock')}>
            <span>{t('Batas stok menipis')}</span>
            <input type="number" min="0" inputMode="numeric" value={form.minStock} onChange={set('minStock')} />
            <FieldError msg={errors.minStock} />
          </label>
        </div>
        <div className={cls('barcode')}>
          <label htmlFor="barcode-input">
            {t('Barcode pabrik')} <span className="muted">{t('(opsional)')}</span>
          </label>
          <div className="search-row">
            <input
              id="barcode-input"
              value={form.barcode}
              onChange={set('barcode')}
              placeholder={t('mis. 8991234567890')}
              maxLength={64}
              inputMode="numeric"
            />
            <button type="button" className="btn" onClick={() => setScanBarcode(true)}>
              <Icon name="scan" size={18} /> {t('Scan')}
            </button>
          </div>
          {errors.barcode ? (
            <FieldError msg={errors.barcode} />
          ) : (
            <small className="hint">{t('Isi kalau barangnya sudah punya barcode dari pabrik. Kalau tidak, barang tetap bisa di-scan lewat label QR.')}</small>
          )}
        </div>
        {!product && (
          <p className="muted small">
            {t('Barang baru dimulai dengan stok 0. Setelah disimpan, catat stok awal lewat menu')} <strong>{t('Catat Stok')}</strong>, {t('pilih')} <strong>{t('Barang masuk')}</strong>.
          </p>
        )}
        <div className="form-actions">
          {product && (
            <button type="button" className="btn ghost" style={{ marginRight: 'auto' }} onClick={() => onToggleActive(product)}>
              {product.active ? t('Nonaktifkan barang') : t('Aktifkan barang')}
            </button>
          )}
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('Batal')}
          </button>
          <SubmitButton loading={saving}>{t('Simpan')}</SubmitButton>
        </div>
      </form>
      {scanBarcode && (
        <ScanDialog
          title={t('Scan barcode pabrik')}
          onResult={(code) => {
            setScanBarcode(false);
            const next = { ...form, barcode: code.trim() };
            setForm(next);
            setErrors((x) => ({ ...x, barcode: validateProduct(next).barcode }));
          }}
          onClose={() => setScanBarcode(false)}
        />
      )}
    </Modal>
  );
}
