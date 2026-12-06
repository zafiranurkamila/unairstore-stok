import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Icon from './Icon.jsx';
import ProductImage from './ProductImage.jsx';
import { MOVEMENT_TYPES, fmtNumber } from '../format.js';
import { t } from '../i18n.js';
import { useStore } from '../store.jsx';

const SEEN_KEY = 'stok_notif_seen';

function readSeen() {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY)) || {};
  } catch {
    return {};
  }
}

function timeAgo(iso) {
  const diff = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return t('baru saja');
  if (diff < 3600) return t('{n} menit lalu', { n: Math.floor(diff / 60) });
  if (diff < 86400) return t('{n} jam lalu', { n: Math.floor(diff / 3600) });
  return t('{n} hari lalu', { n: Math.floor(diff / 86400) });
}

/**
 * Lonceng notifikasi:
 * - stok habis / menipis (ringkasan),
 * - admin: permintaan koreksi yang menunggu izin,
 * - staff: koreksi yang sudah disetujui atau ditolak admin,
 * - update stok terbaru dari orang lain.
 * Notifikasi transaksi membuka rincian riwayatnya, notifikasi stok membuka halaman Barang.
 */
export default function NotificationBell() {
  const location = useLocation();
  const { user, isAdmin } = useAuth();
  const { storeId } = useStore();
  const [products, setProducts] = useState([]);
  const [moves, setMoves] = useState([]);
  const [pending, setPending] = useState([]);
  const [mine, setMine] = useState([]);
  const [seen, setSeen] = useState(readSeen);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const load = useCallback(() => {
    api('/api/products', { params: { storeId } }).then(setProducts).catch(() => {});
    api('/api/movements', { params: { storeId, page: 0, size: 15 } })
      .then((r) => setMoves(r.items || []))
      .catch(() => {});
    if (isAdmin) api('/api/corrections/pending').then(setPending).catch(() => {});
    else api('/api/corrections/mine').then(setMine).catch(() => {});
  }, [storeId, isAdmin]);

  // muat ulang setiap pindah halaman
  useEffect(() => {
    load();
    setOpen(false);
  }, [load, location.pathname, location.search]);

  // langsung diperbarui setelah ada yang disimpan, dan cek update orang lain tiap menit
  useEffect(() => {
    window.addEventListener('stok:changed', load);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 60000);
    return () => {
      window.removeEventListener('stok:changed', load);
      clearInterval(timer);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const habis = products.filter((p) => p.lowStock && p.totalStock === 0);
  const menipis = products.filter((p) => p.lowStock && p.totalStock > 0);
  const lastSeen = seen.at ? new Date(seen.at).getTime() : 0;
  const isNew = (iso) => iso && new Date(iso).getTime() > lastSeen;

  const items = [];
  if (habis.length > 0) {
    items.push({
      key: 'habis',
      tone: 'bad',
      icon: 'alert',
      title: t('{n} barang stoknya habis', { n: habis.length }),
      text: habis.slice(0, 3).map((p) => p.name).join(', ') + (habis.length > 3 ? t(', dan lainnya') : ''),
      to: '/barang?status=habis',
      unread: habis.length > (seen.habis || 0),
    });
  }
  if (menipis.length > 0) {
    items.push({
      key: 'menipis',
      tone: 'warn',
      icon: 'alert',
      title: t('{n} barang stoknya menipis', { n: menipis.length }),
      text: menipis.slice(0, 3).map((p) => p.name).join(', ') + (menipis.length > 3 ? t(', dan lainnya') : ''),
      to: '/barang?status=menipis',
      unread: menipis.length > (seen.menipis || 0),
    });
  }
  pending.forEach((c) => {
    items.push({
      key: `p${c.id}`,
      tone: 'fix',
      icon: 'edit',
      title: t('{name} minta izin koreksi', { name: c.requestedByName }),
      text:
        c.newQuantity === 0
          ? t('{product}: batalkan transaksi', { product: c.productName })
          : t('{product}: {a} jadi {b} pcs', { product: c.productName, a: c.oldQuantity, b: c.newQuantity }),
      time: c.createdAt,
      to: `/riwayat?id=${c.movementId}`,
      unread: true,
    });
  });
  mine.forEach((c) => {
    const ok = c.status === 'APPROVED';
    items.push({
      key: `m${c.id}`,
      tone: ok ? 'ok' : 'bad',
      icon: ok ? 'check' : 'x',
      title: ok ? t('Koreksimu disetujui admin') : t('Koreksimu ditolak admin'),
      text: `${c.productName}${c.reviewNote ? `, ${c.reviewNote}` : ''}`,
      time: c.reviewedAt,
      to: `/riwayat?id=${c.movementId}`,
      unread: isNew(c.reviewedAt),
    });
  });
  moves.forEach((m) => {
    const self = m.userId === user.id;
    items.push({
      key: `v${m.id}`,
      image: m.productImageUrl,
      title: m.productName,
      text: t('{who} mencatat {type} {qty} pcs', {
        who: self ? t('Kamu') : m.userName,
        type: t(MOVEMENT_TYPES[m.type]?.label || m.type).toLowerCase(),
        qty: fmtNumber(m.quantity),
      }) + (storeId ? '' : ` ${t('di')} ${m.storeName}`),
      time: m.createdAt,
      to: `/riwayat?id=${m.id}`,
      unread: isNew(m.createdAt),
    });
  });

  const count = items.filter((x) => x.unread).length;

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    // tandai sudah dibaca saat panel dibuka, titik baru tetap tampil sampai panel ditutup
    const next = { at: new Date().toISOString(), habis: habis.length, menipis: menipis.length };
    localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  }

  // setelah panel ditutup, notifikasi yang tadi terlihat dianggap sudah dibaca
  useEffect(() => {
    if (!open) setSeen(readSeen());
  }, [open]);

  return (
    <div className="notif" ref={ref}>
      <button
        type="button"
        className={`icon-circle ${open ? 'on' : ''}`}
        onClick={toggle}
        aria-label={count > 0 ? t('{n} notifikasi baru', { n: count }) : t('Notifikasi')}
        aria-expanded={open}
      >
        <Icon name="bell" size={19} />
        {count > 0 && <span className="dot-count">{count > 99 ? '99+' : count}</span>}
      </button>

      {open && (
        <div className="notif-panel" role="dialog" aria-label={t('Notifikasi')}>
          <div className="notif-head">
            <strong>{t('Notifikasi')}</strong>
            <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label={t('Tutup')}>
              <Icon name="x" size={18} />
            </button>
          </div>

          {items.length === 0 ? (
            <div className="notif-empty">
              <Icon name="check" size={22} />
              <p>{t('Belum ada notifikasi. Stok aman dan belum ada update baru.')}</p>
            </div>
          ) : (
            <ul className="notif-list">
              {items.map((x) => (
                <li key={x.key} className={x.unread ? 'unread' : ''}>
                  <Link to={x.to} className="notif-item" onClick={() => setOpen(false)}>
                    {x.image !== undefined ? (
                      <ProductImage url={x.image} alt="" className="thumb sm" />
                    ) : (
                      <span className={`notif-icon tone-${x.tone}`}>
                        <Icon name={x.icon} size={16} />
                      </span>
                    )}
                    <span className="notif-text">
                      <strong>{x.title}</strong>
                      <small>{x.text}</small>
                      {x.time && <small className="notif-time">{timeAgo(x.time)}</small>}
                    </span>
                    {x.unread && <span className="notif-dot" aria-label={t('Baru')} />}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <Link to="/riwayat" className="notif-foot" onClick={() => setOpen(false)}>
            {t('Lihat semua riwayat stok')}
          </Link>
        </div>
      )}
    </div>
  );
}
