import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { MOVEMENT_TYPES, fmtNumber, previewStock } from '../format.js';
import MovementBadge from '../components/MovementBadge.jsx';

export default function RecordPage() {
  const { isAdmin } = useAuth();
  const [params] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState(params.get('productId') || '');
  const [filter, setFilter] = useState('');
  const [type, setType] = useState('MASUK');
  const [qty, setQty] = useState('');
  const [countGudang, setCountGudang] = useState('');
  const [countDisplay, setCountDisplay] = useState('');
  const [note, setNote] = useState('');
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
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || String(p.id) === String(productId)
    );
  }, [products, filter, productId]);

  const types = Object.entries(MOVEMENT_TYPES).filter(([, t]) => !t.admin || isAdmin);
  const isOpname = type === 'STOK_OPNAME';
  const preview = product ? previewStock(type, product.stockGudang, product.stockDisplay, qty, countGudang, countDisplay) : null;
  const qtyValid = isOpname ? countGudang !== '' && countDisplay !== '' : Number(qty) > 0;
  const canSubmit = product && qtyValid && preview && (!isOpname || note.trim()) && !saving;

  async function submit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError('');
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
      setQty('');
      setNote('');
      await loadProducts();
    } catch (err) {
      setError(err.message);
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

      <form className="card form" onSubmit={submit}>
        <fieldset className="field">
          <legend>1. Jenis transaksi</legend>
          <div className="type-grid">
            {types.map(([key, t]) => (
              <label key={key} className={`type-option tone-${t.tone} ${type === key ? 'selected' : ''}`}>
                <input type="radio" name="type" value={key} checked={type === key} onChange={() => setType(key)} />
                <strong>{t.label}</strong>
                <small>{t.hint}</small>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <span className="label">2. Pilih barang</span>
          <input
            placeholder="Ketik untuk mencari nama atau kode…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Cari barang"
          />
          <select value={productId} onChange={(e) => setProductId(e.target.value)} required aria-label="Barang">
            <option value="">— pilih barang ({visibleProducts.length}) —</option>
            {visibleProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name} (gudang {p.stockGudang}, display {p.stockDisplay})
              </option>
            ))}
          </select>
        </div>

        {isOpname ? (
          <div className="form-row">
            <label className="field">
              <span>3. Hasil hitung gudang</span>
              <input type="number" min="0" value={countGudang} onChange={(e) => setCountGudang(e.target.value)} required />
            </label>
            <label className="field">
              <span>Hasil hitung display</span>
              <input type="number" min="0" value={countDisplay} onChange={(e) => setCountDisplay(e.target.value)} required />
            </label>
          </div>
        ) : (
          <label className="field">
            <span>3. Jumlah (pcs)</span>
            <input
              type="number"
              min="1"
              inputMode="numeric"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="mis. 50"
              required
            />
          </label>
        )}

        <label className="field">
          <span>Catatan {isOpname ? '(wajib)' : '(opsional)'}</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={255}
            placeholder={isOpname ? 'mis. Hasil stok opname akhir bulan' : 'mis. Kiriman dari vendor, no. nota 123'}
            required={isOpname}
          />
        </label>

        {product && (
          <div className={`preview ${preview ? '' : 'invalid'}`}>
            <div>
              <span className="muted small">Gudang</span>
              <strong>
                {product.stockGudang} → {preview ? preview.gudang : '?'}
              </strong>
            </div>
            <div>
              <span className="muted small">Display</span>
              <strong>
                {product.stockDisplay} → {preview ? preview.display : '?'}
              </strong>
            </div>
            {!preview && <p className="small">Stok tidak cukup untuk jumlah ini.</p>}
          </div>
        )}

        <button className="btn primary block" disabled={!canSubmit}>
          {saving ? 'Menyimpan…' : 'Simpan transaksi'}
        </button>
      </form>
    </>
  );
}
