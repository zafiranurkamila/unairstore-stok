import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { MOVEMENT_TYPES, fmtNumber, previewStock } from '../format.js';
import MovementBadge from '../components/MovementBadge.jsx';
import ProductImage from '../components/ProductImage.jsx';
import Icon from '../components/Icon.jsx';
import { FieldError, SubmitButton, clearError, hasErrors } from '../components/FormBits.jsx';

export default function RecordPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState(params.get('productId') || '');
  const [filter, setFilter] = useState('');
  const [type, setType] = useState('MASUK');
  const [qty, setQty] = useState('');
  const [countGudang, setCountGudang] = useState('');
  const [countDisplay, setCountDisplay] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);

  const loadProducts = useCallback(
    () => api('/api/products').then(setProducts).catch((e) => setError(e.message)),
    []
  );
  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const product = products.find((p) => String(p.id) === String(productId));

  // isi otomatis form stok opname dengan angka sistem saat barang dipilih
  useEffect(() => {
    if (product && type === 'STOK_OPNAME') {
      setCountGudang(String(product.stockGudang));
      setCountDisplay(String(product.stockDisplay));
    }
  }, [product, type]);

  const visibleProducts = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [products, filter, productId]);

  const types = Object.entries(MOVEMENT_TYPES).filter(([, t]) => !t.admin || isAdmin);
  const isOpname = type === 'STOK_OPNAME';
  const preview = product ? previewStock(type, product.stockGudang, product.stockDisplay, qty, countGudang, countDisplay) : null;

  function validate() {
    const e = {};
    if (!productId) e.product = 'Pilih barang terlebih dahulu';
    if (isOpname) {
      for (const [key, val, label] of [
        ['countGudang', countGudang, 'gudang'],
        ['countDisplay', countDisplay, 'display'],
      ]) {
        if (val === '') e[key] = `Isi hasil hitung ${label}`;
        else if (Number(val) < 0 || !Number.isInteger(Number(val))) e[key] = 'Harus bilangan bulat 0 atau lebih';
      }
      if (!note.trim()) e.note = 'Catatan wajib diisi untuk stok opname';
    } else {
      const n = Number(qty);
      if (qty === '') e.qty = 'Jumlah wajib diisi';
      else if (!Number.isInteger(n) || n < 1) e.qty = 'Jumlah harus bilangan bulat minimal 1';
      else if (n > 100000) e.qty = 'Jumlah terlalu besar';
      else if (product && !preview) {
        const where = ['PINDAH_DISPLAY', 'RUSAK_GUDANG'].includes(type) ? 'gudang' : 'display';
        const avail = where === 'gudang' ? product.stockGudang : product.stockDisplay;
        e.qty = `Stok ${where} hanya ${avail}, tidak cukup`;
      }
    }
    return e;
  }

  function pickProduct(id) {
    setProductId(id === '' ? '' : String(id));
    clearError(setErrors, 'product');
    clearError(setErrors, 'qty');
  }

  function changeType(key) {
    setType(key);
    setErrors({});
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    const v = validate();
    setErrors(v);
    if (hasErrors(v)) {
      toast.error('Masih ada isian yang perlu diperbaiki');
      return;
    }
    setSaving(true);
    try {
      const body = {
        productId: Number(productId),
        type,
        note: note.trim() || null,
        ...(isOpname
          ? { countGudang: Number(countGudang), countDisplay: Number(countDisplay) }
          : { quantity: Number(qty) }),
      };
      const saved = await api('/api/movements', { method: 'POST', body });
      setLastSaved(saved);
      toast.success(`${MOVEMENT_TYPES[saved.type].label}: ${saved.productName} tersimpan`);
      setQty('');
      setNote('');
      await loadProducts();
    } catch (err) {
      setError(err.message);
      toast.error('Gagal menyimpan transaksi');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Catat perubahan stok</h1>
          <p className="muted">Pengganti catatan kertas: setiap perubahan tercatat dengan nama staff dan waktunya.</p>
        </div>
      </div>

      {lastSaved && (
        <div className="alert success">
          Tersimpan: <MovementBadge type={lastSaved.type} /> {lastSaved.productName}, {fmtNumber(lastSaved.quantity)} pcs.
          Stok sekarang: gudang <strong>{lastSaved.gudangAfter}</strong>, display <strong>{lastSaved.displayAfter}</strong>.{' '}
          <Link to="/riwayat" className="link">
            Lihat riwayat
          </Link>
        </div>
      )}
      {error && <div className="alert error">{error}</div>}

      <form className="card form" onSubmit={submit} noValidate>
        <fieldset className="field">
          <legend>1. Jenis transaksi</legend>
          <div className="type-chips" role="radiogroup">
            {types.map(([key, t]) => (
              <label key={key} className={`type-chip ${type === key ? 'selected' : ''}`}>
                <input type="radio" name="type" value={key} checked={type === key} onChange={() => changeType(key)} />
                {t.label}
              </label>
            ))}
          </div>
          <small className="hint">{MOVEMENT_TYPES[type].hint}</small>
        </fieldset>

        <div className={`field ${errors.product ? 'invalid' : ''}`}>
          <span className="label">2. Pilih barang</span>
          {product ? (
            <div className="picked">
              <ProductImage url={product.imageUrl} alt={product.name} className="thumb lg" />
              <div>
                <strong>{product.name}</strong>
                <small className="block">
                  {product.sku}, gudang {product.stockGudang}, display {product.stockDisplay}
                </small>
              </div>
              <button type="button" className="btn small" onClick={() => pickProduct('')}>
                Ganti
              </button>
            </div>
          ) : (
            <>
              <label className="search">
                <Icon name="search" size={18} />
                <input
                  placeholder="Ketik nama atau kode barang…"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  aria-label="Cari barang"
                  aria-invalid={Boolean(errors.product)}
                />
              </label>
              <div className="picker-list" role="listbox" aria-label="Daftar barang">
                {visibleProducts.length === 0 && <p className="muted small">Barang tidak ditemukan.</p>}
                {visibleProducts.map((p) => (
                  <button type="button" key={p.id} className="picker-item" onClick={() => pickProduct(p.id)}>
                    <ProductImage url={p.imageUrl} alt="" />
                    <span>
                      <strong>{p.name}</strong>
                      <small>
                        {p.sku}, gudang {p.stockGudang}, display {p.stockDisplay}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          <FieldError msg={errors.product} />
        </div>

        {isOpname ? (
          <div className="form-row">
            <label className={`field ${errors.countGudang ? 'invalid' : ''}`}>
              <span>3. Hasil hitung gudang</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={countGudang}
                onChange={(e) => {
                  setCountGudang(e.target.value);
                  clearError(setErrors, 'countGudang');
                }}
              />
              <FieldError msg={errors.countGudang} />
            </label>
            <label className={`field ${errors.countDisplay ? 'invalid' : ''}`}>
              <span>Hasil hitung display</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={countDisplay}
                onChange={(e) => {
                  setCountDisplay(e.target.value);
                  clearError(setErrors, 'countDisplay');
                }}
              />
              <FieldError msg={errors.countDisplay} />
            </label>
          </div>
        ) : (
          <label className={`field ${errors.qty ? 'invalid' : ''}`}>
            <span>3. Jumlah (pcs)</span>
            <input
              type="number"
              min="1"
              inputMode="numeric"
              value={qty}
              onChange={(e) => {
                setQty(e.target.value);
                clearError(setErrors, 'qty');
              }}
              placeholder="mis. 50"
            />
            <FieldError msg={errors.qty} />
          </label>
        )}

        <label className={`field ${errors.note ? 'invalid' : ''}`}>
          <span>Catatan {isOpname ? '(wajib)' : '(opsional)'}</span>
          <input
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              clearError(setErrors, 'note');
            }}
            maxLength={255}
            placeholder={isOpname ? 'mis. Hasil stok opname akhir bulan' : 'mis. Kiriman dari vendor, no. nota 123'}
          />
          <FieldError msg={errors.note} />
        </label>

        {product && (
          <div className={`preview ${preview ? '' : 'invalid'}`}>
            <div>
              <span className="muted small">Gudang</span>
              <strong>
                {product.stockGudang} <span className="jadi">jadi</span> {preview ? preview.gudang : '?'}
              </strong>
            </div>
            <div>
              <span className="muted small">Display</span>
              <strong>
                {product.stockDisplay} <span className="jadi">jadi</span> {preview ? preview.display : '?'}
              </strong>
            </div>
            {!preview && <p className="small">Stok tidak cukup untuk jumlah ini.</p>}
          </div>
        )}

        <SubmitButton loading={saving} className="btn primary block">
          Simpan transaksi
        </SubmitButton>
      </form>
    </>
  );
}
