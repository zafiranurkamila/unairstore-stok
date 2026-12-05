import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { fmtDateTime, fmtNumber, fmtRupiah } from '../format.js';
import Icon from '../components/Icon.jsx';
import MovementBadge from '../components/MovementBadge.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { t } from '../i18n.js';
import { useAuth } from '../auth.jsx';
import { useStore } from '../store.jsx';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const { isAdmin } = useAuth();
  const [pendingFix, setPendingFix] = useState(0);

  useEffect(() => {
    if (isAdmin) api('/api/corrections/pending/count').then((r) => setPendingFix(r.count)).catch(() => {});
  }, [isAdmin]);

  const { storeId, storeLabel } = useStore();

  useEffect(() => {
    setData(null);
    api('/api/dashboard', { params: { storeId } }).then(setData).catch((e) => setError(e.message));
  }, [storeId]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('Dashboard')}</h1>
          <p className="muted">{t('Ringkasan stok {store} hari ini.', { store: storeLabel })}</p>
        </div>
        <Link to="/catat" className="btn primary">
          <Icon name="plus" size={18} /> {t('Catat stok')}
        </Link>
      </div>

      {error && <div className="alert error">{error}</div>}
      {pendingFix > 0 && (
        <Link to="/riwayat" className="alert warn notice-link">
          <Icon name="alert" size={18} />
          <span>{t('Ada {n} permintaan koreksi dari staff yang menunggu izin kamu.', { n: pendingFix })}</span>
          <strong>{t('Lihat')}</strong>
        </Link>
      )}
      {!data && !error && <div className="card muted">{t('Memuat data…')}</div>}

      {data && (
        <>
          <section className="stats">
            <Stat label="Stok di gudang" value={fmtNumber(data.totalGudang)} unit="pcs" tone="highlight" />
            <Stat label="Stok di display" value={fmtNumber(data.totalDisplay)} unit="pcs" />
            <Stat label="Jenis barang aktif" value={fmtNumber(data.productCount)} />
            <Stat
              label="Stok menipis"
              value={fmtNumber(data.lowStockCount)}
              tone={data.lowStockCount > 0 ? 'warn' : undefined}
            />
          </section>

          <section className="stats small-stats">
            <Stat label="Transaksi hari ini" value={fmtNumber(data.movementsToday)} />
            <Stat label="Terjual hari ini" value={fmtNumber(data.soldToday)} unit="pcs" />
            <Stat label="Barang masuk hari ini" value={fmtNumber(data.incomingToday)} unit="pcs" />
            <Stat label="Nilai stok (harga jual)" value={fmtRupiah(data.stockValue)} />
          </section>

          <div className="grid-2">
            <section className="card">
              <div className="card-head">
                <h2>
                  <Icon name="alert" size={18} /> {t('Stok menipis')}
                </h2>
                <Link to="/barang" className="link">
                  {t('Lihat semua barang')}
                </Link>
              </div>
              {data.lowStock.length === 0 ? (
                <p className="muted">{t('Semua stok aman.')}</p>
              ) : (
                <ul className="rows">
                  {data.lowStock.map((p) => (
                    <li key={p.id}>
                      <div className="with-thumb">
                        <ProductImage url={p.imageUrl} alt={p.name} />
                        <div>
                        <strong>{p.name}</strong>
                        <small className="muted">
                          {p.sku}, {t('minimum')} {p.minStock}
                        </small>
                        </div>
                      </div>
                      <div className="right">
                        <span className={`pill ${p.totalStock === 0 ? 'danger' : 'warn'}`}>{t('{n} tersisa', { n: p.totalStock })}</span>
                        <small className="muted">
                          {t('Gudang {g}, display {d}', { g: p.stockGudang, d: p.stockDisplay })}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card">
              <div className="card-head">
                <h2>
                  <Icon name="list" size={18} /> {t('Aktivitas terakhir')}
                </h2>
                <Link to="/riwayat" className="link">
                  {t('Riwayat lengkap')}
                </Link>
              </div>
              {data.recentMovements.length === 0 ? (
                <p className="muted">{t('Belum ada transaksi stok.')}</p>
              ) : (
                <ul className="rows">
                  {data.recentMovements.map((m) => (
                    <li key={m.id}>
                      <div className="with-thumb">
                        <ProductImage url={m.productImageUrl} alt={m.productName} />
                        <div>
                        <strong>{m.productName}</strong>
                        <small className="muted">
                          {m.userName}, {fmtDateTime(m.createdAt)}
                        </small>
                        </div>
                      </div>
                      <div className="right">
                        <MovementBadge type={m.type} />
                        <small className="muted">{m.quantity} pcs</small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

function Stat({ label, value, unit, tone }) {
  return (
    <div className={`stat ${tone || ''}`}>
      <span className="stat-label">{t(label)}</span>
      <span className="stat-value">
        {value}
        {unit && <small> {unit}</small>}
      </span>
    </div>
  );
}
