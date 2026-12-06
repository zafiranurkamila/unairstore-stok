import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { fmtRupiah } from '../format.js';
import Select from '../components/Select.jsx';
import Icon from '../components/Icon.jsx';
import { t } from '../i18n.js';

/** Halaman cetak label QR. Isi QR = kode barang (SKU), jadi bisa di-scan di menu Catat Stok. */
export default function LabelPage() {
  const [products, setProducts] = useState([]);
  const [qr, setQr] = useState({}); // sku -> svg
  const [error, setError] = useState('');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(null); // Set id yang dicetak; null = semua
  const [copies, setCopies] = useState(1);

  useEffect(() => {
    api('/api/products')
      .then(setProducts)
      .catch((e) => setError(e.message));
  }, []);

  // buat gambar QR untuk semua barang (library dimuat saat halaman ini dibuka saja)
  useEffect(() => {
    if (products.length === 0) return;
    let cancelled = false;
    import('qrcode').then(async ({ default: QRCode }) => {
      const out = {};
      for (const p of products) {
        out[p.sku] = await QRCode.toString(p.sku, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
      }
      if (!cancelled) setQr(out);
    });
    return () => {
      cancelled = true;
    };
  }, [products]);

  const categories = useMemo(() => [...new Set(products.map((p) => p.category))].sort(), [products]);
  const q = query.trim().toLowerCase();
  const shown = products.filter(
    (p) => (!category || p.category === category) && (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
  );
  const isPicked = (p) => (picked ? picked.has(p.id) : true);
  const toPrint = shown.filter(isPicked);

  function toggle(p) {
    const next = new Set(picked ?? products.map((x) => x.id));
    if (next.has(p.id)) next.delete(p.id);
    else next.add(p.id);
    setPicked(next);
  }
  function pickAll(on) {
    setPicked(on ? null : new Set());
  }

  const labels = toPrint.flatMap((p) => Array.from({ length: copies }, (_, i) => ({ p, key: `${p.id}-${i}` })));

  return (
    <>
      <div className="page-head no-print">
        <div>
          <h1>{t('Cetak label QR')}</h1>
          <p className="muted">{t('Tempel label di rak atau barang, lalu scan di menu Catat Stok.')}</p>
        </div>
        <div className="head-actions">
          <Link className="btn ghost" to="/barang">
            {t('Kembali')}
          </Link>
          <button className="btn primary" onClick={() => window.print()} disabled={labels.length === 0}>
            <Icon name="printer" size={18} /> {t('Cetak {n} label', { n: labels.length })}
          </button>
        </div>
      </div>

      {error && <div className="alert error no-print">{error}</div>}

      <div className="card label-tools no-print">
        <label className="search">
          <Icon name="search" size={18} />
          <input placeholder={t('Cari nama atau kode barang')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t('Kategori')}>
          <option value="">{t('Semua kategori')}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <label className="label-copies">
          {t('Jumlah per barang')}
          <Select value={copies} onChange={(e) => setCopies(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 10].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </label>
        <div className="label-pick">
          <button type="button" className="btn small ghost" onClick={() => pickAll(true)}>
            {t('Pilih semua')}
          </button>
          <button type="button" className="btn small ghost" onClick={() => pickAll(false)}>
            {t('Kosongkan')}
          </button>
        </div>
      </div>
      <p className="muted small no-print">{t('Klik label untuk memilih atau membatalkan. Label yang abu-abu tidak ikut dicetak.')}</p>

      <div className="labels">
        {shown.map((p) =>
          Array.from({ length: copies }, (_, i) => (
            <button
              type="button"
              key={`${p.id}-${i}`}
              className={`qr-label ${isPicked(p) ? '' : 'off'}`}
              onClick={() => toggle(p)}
              aria-pressed={isPicked(p)}
            >
              <span className="qr-img" dangerouslySetInnerHTML={{ __html: qr[p.sku] || '' }} />
              <span className="qr-text">
                <strong>{p.name}</strong>
                <span className="qr-sku">{p.sku}</span>
                <span>{fmtRupiah(p.price)}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </>
  );
}
