import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { MOVEMENT_TYPES, fmtNumber, previewStock } from '../format.js';
import MovementBadge from '../components/MovementBadge.jsx';
import ProductImage from '../components/ProductImage.jsx';
import Icon from '../components/Icon.jsx';
import ScanDialog from '../components/ScanDialog.jsx';
import SuccessDialog from '../components/SuccessDialog.jsx';
import { findByCode } from '../scan.js';
import { t } from '../i18n.js';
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
  const [scanning, setScanning] = useState(false);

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
    const list = q
      ? products.filter(
          (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
        )
      : products;
    // barang yang masih ada stoknya ditaruh paling atas
    return [...list].sort((a, b) => (b.totalStock > 0) - (a.totalStock > 0) || a.name.localeCompare(b.name));
  }, [products, filter, productId]);

  const types = Object.entries(MOVEMENT_TYPES).filter(([, t]) => !t.admin || isAdmin);
  const isOpname = type === 'STOK_OPNAME';
  const preview = product ? previewStock(type, product.stockGudang, product.stockDisplay, qty, countGudang, countDisplay) : null;

  function validate() {
    const e = {};
    if (!productId) e.product = t('Pilih barang terlebih dahulu');
    if (isOpname) {
      for (const [key, val, label] of [
        ['countGudang', countGudang, t('gudang')],
        ['countDisplay', countDisplay, t('display')],
      ]) {
        if (val === '') e[key] = t('Isi hasil hitung {where}', { where: label });
        else if (Number(val) < 0 || !Number.isInteger(Number(val))) e[key] = t('Harus bilangan bulat 0 atau lebih');
      }
      if (!note.trim()) e.note = t('Catatan wajib diisi untuk stok opname');
    } else {
      const n = Number(qty);
      if (qty === '') e.qty = t('Jumlah wajib diisi');
      else if (!Number.isInteger(n) || n < 1) e.qty = t('Jumlah harus bilangan bulat minimal 1');
      else if (n > 100000) e.qty = t('Jumlah terlalu besar');
      else if (product && !preview) {
        const where = ['PINDAH_DISPLAY', 'RUSAK_GUDANG'].includes(type) ? 'gudang' : 'display';
        const avail = where === 'gudang' ? product.stockGudang : product.stockDisplay;
        e.qty = t('Stok {where} hanya {n}, tidak cukup', { where: t(where), n: avail });
      }
    }
    return e;
  }

  function pickProduct(id) {
    setProductId(id === '' ? '' : String(id));
    clearError(setErrors, 'product');
    clearError(setErrors, 'qty');
  }

  // hasil scan kamera, ketik manual, atau alat scanner (tekan Enter di kolom cari)
  function handleCode(code) {
    const found = findByCode(products, code);
    if (!found) {
      toast.error(t('Kode {code} belum terdaftar di barang mana pun', { code: String(code).trim() }));
      return false;
    }
    setScanning(false);
    setFilter('');
    pickProduct(found.id);
    toast.success(t('Barang ditemukan: {name}', { name: found.name }));
    return true;
  }

  function onSearchKey(e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (findByCode(products, filter)) handleCode(filter);
    else if (visibleProducts.length === 1) pickProduct(visibleProducts[0].id);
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
      toast.error(t('Masih ada isian yang perlu diperbaiki'));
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
      // kosongkan form supaya siap untuk catatan berikutnya
      setProductId('');
      setFilter('');
      setType('MASUK');
      setQty('');
      setNote('');
      setCountGudang('');
      setCountDisplay('');
      setErrors({});
      window.scrollTo({ top: 0, behavior: 'smooth' });
      await loadProducts();
    } catch (err) {
      setError(err.message);
      toast.error(t('Gagal menyimpan transaksi'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('Catat perubahan stok')}</h1>
          <p className="muted">{t('Pengganti catatan kertas: setiap perubahan tercatat dengan nama staff dan waktunya.')}</p>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <form className="card form" onSubmit={submit} noValidate>
        <fieldset className="field">
          <legend>1. {t('Jenis transaksi')}</legend>
          <div className="type-chips" role="radiogroup">
            {types.map(([key, mt]) => (
              <label key={key} className={`type-chip ${type === key ? 'selected' : ''}`}>
                <input type="radio" name="type" value={key} checked={type === key} onChange={() => changeType(key)} />
                {t(mt.label)}
              </label>
            ))}
          </div>
          <small className="hint">{t(MOVEMENT_TYPES[type].hint)}</small>
        </fieldset>

        <div className={`field ${errors.product ? 'invalid' : ''}`}>
          <span className="label">2. {t('Pilih barang')}</span>
          {product ? (
            <div className="picked">
              <ProductImage url={product.imageUrl} alt={product.name} className="thumb lg" />
              <div>
                <strong>{product.name}</strong>
                <small className="block">
                  {product.sku}, {t('gudang')} {product.stockGudang}, {t('display')} {product.stockDisplay}
                </small>
              </div>
              <button type="button" className="btn small" onClick={() => pickProduct('')}>
                {t('Ganti')}
              </button>
            </div>
          ) : (
            <>
              <div className="search-row">
                <label className="search">
                  <Icon name="search" size={18} />
                  <input
                    placeholder={t('Ketik nama atau kode barang…')}
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    onKeyDown={onSearchKey}
                    aria-label={t('Cari barang')}
                    aria-invalid={Boolean(errors.product)}
                  />
                </label>
                <button type="button" className="btn primary" onClick={() => setScanning(true)}>
                  <Icon name="scan" size={18} />
                  {t('Scan')}
                </button>
              </div>
              <div className="picker-list" role="listbox" aria-label={t('Daftar barang')}>
                {visibleProducts.length === 0 && <p className="muted small">{t('Barang tidak ditemukan.')}</p>}
                {visibleProducts.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    className={`picker-item ${p.totalStock > 0 ? 'has-stock' : 'no-stock'}`}
                    onClick={() => pickProduct(p.id)}
                  >
                    <ProductImage url={p.imageUrl} alt="" />
                    <span className="picker-text">
                      <strong>{p.name}</strong>
                      <small>
                        {p.sku}, {t('gudang')} {p.stockGudang}, {t('display')} {p.stockDisplay}
                      </small>
                    </span>
                    <span className={`stock-tag ${p.totalStock > 0 ? 'on' : ''}`}>
                      {p.totalStock > 0 ? fmtNumber(p.totalStock) : t('Habis')}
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
              <span>3. {t('Hasil hitung gudang')}</span>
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
              <span>{t('Hasil hitung display')}</span>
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
            <span>3. {t('Jumlah (pcs)')}</span>
            <input
              type="number"
              min="1"
              inputMode="numeric"
              value={qty}
              onChange={(e) => {
                setQty(e.target.value);
                clearError(setErrors, 'qty');
              }}
              placeholder={t('mis. 50')}
            />
            <FieldError msg={errors.qty} />
          </label>
        )}

        <label className={`field ${errors.note ? 'invalid' : ''}`}>
          <span>{t('Catatan')} {isOpname ? t('(wajib)') : t('(opsional)')}</span>
          <input
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              clearError(setErrors, 'note');
            }}
            maxLength={255}
            placeholder={isOpname ? t('mis. Hasil stok opname akhir bulan') : t('mis. Kiriman dari vendor, no. nota 123')}
          />
          <FieldError msg={errors.note} />
        </label>

        {product && (
          <div className={`preview ${preview ? '' : 'invalid'}`}>
            <div>
              <span className="muted small">{t('Gudang')}</span>
              <strong>
                {product.stockGudang} <span className="jadi">{t('jadi')}</span> {preview ? preview.gudang : '?'}
              </strong>
            </div>
            <div>
              <span className="muted small">{t('Display')}</span>
              <strong>
                {product.stockDisplay} <span className="jadi">{t('jadi')}</span> {preview ? preview.display : '?'}
              </strong>
            </div>
            {!preview && <p className="small">{t('Stok tidak cukup untuk jumlah ini.')}</p>}
          </div>
        )}

        <SubmitButton loading={saving} className="btn primary block">
          {t('Simpan transaksi')}
        </SubmitButton>
      </form>
      {scanning && <ScanDialog onResult={handleCode} onClose={() => setScanning(false)} />}
      {lastSaved && (
        <SuccessDialog title={t('Transaksi tersimpan')} onClose={() => setLastSaved(null)}>
          <p>
            <strong>{lastSaved.productName}</strong> ({lastSaved.productSku})
          </p>
          <dl className="success-detail">
            <dt>{t('Jenis')}</dt>
            <dd>{t(MOVEMENT_TYPES[lastSaved.type].label)}</dd>
            {lastSaved.type !== 'STOK_OPNAME' && (
              <>
                <dt>{t('Jumlah')}</dt>
                <dd>{fmtNumber(lastSaved.quantity)} pcs</dd>
              </>
            )}
            <dt>{t('Stok gudang')}</dt>
            <dd>{fmtNumber(lastSaved.gudangAfter)}</dd>
            <dt>{t('Stok display')}</dt>
            <dd>{fmtNumber(lastSaved.displayAfter)}</dd>
          </dl>
          <Link to="/riwayat" className="link small">
            {t('Lihat riwayat')}
          </Link>
        </SuccessDialog>
      )}
    </>
  );
}
