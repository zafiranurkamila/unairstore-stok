import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import Icon from './Icon.jsx';
import ProductImage from './ProductImage.jsx';
import { t } from '../i18n.js';
import { useStore } from '../store.jsx';

/** Lonceng notifikasi: daftar barang yang stoknya habis atau menipis. */
export default function NotificationBell() {
  const location = useLocation();
  const { storeId } = useStore();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('habis');
  const ref = useRef(null);

  // muat ulang setiap pindah halaman supaya angka selalu terbaru
  useEffect(() => {
    api('/api/products', { params: { storeId } })
      .then((list) => setItems(list.filter((p) => p.lowStock).sort((a, b) => a.totalStock - b.totalStock || a.name.localeCompare(b.name))))
      .catch(() => {});
    setOpen(false);
  }, [location.pathname, location.search, storeId]);

  // tutup kalau klik di luar panel atau tekan Esc
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const habis = items.filter((p) => p.totalStock === 0);
  const menipis = items.filter((p) => p.totalStock > 0);
  const list = tab === 'habis' ? habis : menipis;
  const count = items.length;

  function toggle() {
    if (!open) setTab(habis.length > 0 ? 'habis' : 'menipis');
    setOpen((o) => !o);
  }

  return (
    <div className="notif" ref={ref}>
      <button
        type="button"
        className={`icon-circle ${open ? 'on' : ''}`}
        onClick={toggle}
        aria-label={count > 0 ? t('{n} notifikasi stok', { n: count }) : t('Notifikasi')}
        aria-expanded={open}
      >
        <Icon name="bell" size={19} />
        {count > 0 && <span className="dot-count">{count > 99 ? '99+' : count}</span>}
      </button>

      {open && (
        <div className="notif-panel" role="dialog" aria-label={t('Notifikasi stok')}>
          <div className="notif-head">
            <strong>{t('Notifikasi stok')}</strong>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label={t('Tutup')}>
              <Icon name="x" size={18} />
            </button>
          </div>

          {count === 0 ? (
            <div className="notif-empty">
              <Icon name="check" size={22} />
              <p>{t('Semua stok aman. Belum ada barang yang perlu diisi ulang.')}</p>
            </div>
          ) : (
            <>
              <div className="notif-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={tab === 'habis'} className={tab === 'habis' ? 'on' : ''} onClick={() => setTab('habis')}>
                  {t('Habis')} <span>{habis.length}</span>
                </button>
                <button type="button" role="tab" aria-selected={tab === 'menipis'} className={tab === 'menipis' ? 'on' : ''} onClick={() => setTab('menipis')}>
                  {t('Menipis')} <span>{menipis.length}</span>
                </button>
              </div>

              <ul className="notif-list">
                {list.length === 0 && <li className="notif-none">{t('Tidak ada barang di sini.')}</li>}
                {list.map((p) => (
                  <li key={p.id}>
                    <ProductImage url={p.imageUrl} alt="" className="thumb sm" />
                    <div className="notif-text">
                      <strong>{p.name}</strong>
                      <small>
                        {p.totalStock === 0
                          ? t('Stok habis di gudang dan display')
                          : t('Sisa {total} (gudang {g}, display {d}), batas {min}', { total: p.totalStock, g: p.stockGudang, d: p.stockDisplay, min: p.minStock })}
                      </small>
                    </div>
                    <Link to={`/catat?productId=${p.id}`} className="btn small">
                      {t('Catat')}
                    </Link>
                  </li>
                ))}
              </ul>

              <Link to={`/barang?status=${tab}`} className="notif-foot">
                {t('Lihat di halaman Barang')}
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
