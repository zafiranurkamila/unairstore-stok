import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { MOVEMENT_TYPES, fmtDateTime, fmtNumber, todayWib } from '../format.js';
import Select from '../components/Select.jsx';
import DateInput from '../components/DateInput.jsx';
import Icon from '../components/Icon.jsx';
import MovementBadge from '../components/MovementBadge.jsx';
import ProductImage from '../components/ProductImage.jsx';
import ExportButtons from '../components/ExportButtons.jsx';
import CorrectionDialog from '../components/CorrectionDialog.jsx';
import PhotoDialog from '../components/PhotoDialog.jsx';
import PendingCorrections from '../components/PendingCorrections.jsx';
import MovementDetailDialog from '../components/MovementDetailDialog.jsx';
import { useStore } from '../store.jsx';
import { dateLocale, t } from '../i18n.js';

const PAGE_SIZE = 25;

export default function HistoryPage() {
  const { isAdmin, user } = useAuth();
  const { storeId, storeLabel } = useStore();
  const allStores = storeId === '';
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState({
    productId: params.get('productId') || '',
    type: '',
    userId: '',
    from: '',
    to: '',
  });
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [fixing, setFixing] = useState(null); // transaksi yang mau diubah
  const [photo, setPhoto] = useState(null); // transaksi yang fotonya dilihat
  const [pending, setPending] = useState([]);
  const [detail, setDetail] = useState(null); // id transaksi yang rinciannya dibuka

  // dibuka dari notifikasi: /riwayat?id=123 langsung menampilkan rinciannya
  useEffect(() => {
    const id = params.get('id');
    if (id) {
      setDetail(Number(id));
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  useEffect(() => {
    api('/api/products', { params: { includeInactive: true } }).then(setProducts).catch(() => {});
    if (isAdmin) api('/api/users').then(setUsers).catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    setError('');
    api('/api/movements', { params: { ...filters, storeId, page, size: PAGE_SIZE } })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [filters, page, reload, storeId]);

  // admin: permintaan koreksi yang menunggu izin
  useEffect(() => {
    if (isAdmin) api('/api/corrections/pending').then(setPending).catch(() => {});
  }, [isAdmin, reload]);

  const refresh = () => setReload((n) => n + 1);
  const canEdit = (m) => m.type !== 'KOREKSI' && (isAdmin || m.userId === user.id);

  function statusPill(m) {
    if (m.corrected) return <span className="pill">{t('Sudah dikoreksi')}</span>;
    if (m.correctionStatus === 'PENDING') return <span className="pill warn">{t('Menunggu izin admin')}</span>;
    if (m.correctionStatus === 'REJECTED')
      return (
        <span className="pill danger" title={m.correctionNote || ''}>
          {t('Koreksi ditolak')}
        </span>
      );
    return null;
  }

  function rowActions(m) {
    return (
      <span className="row-actions" onClick={(e) => e.stopPropagation()}>
        {m.hasPhoto && (
          <button type="button" className="icon-btn" onClick={() => setPhoto(m)} aria-label={t('Lihat bukti foto')} title={t('Lihat bukti foto')}>
            <Icon name="image" size={17} />
          </button>
        )}
        {canEdit(m) && (
          <button type="button" className="icon-btn" onClick={() => setFixing(m)} aria-label={t('Ubah transaksi')} title={t('Ubah transaksi')}>
            <Icon name="edit" size={17} />
          </button>
        )}
      </span>
    );
  }

  // isian filter baru dipakai setelah tombol Terapkan ditekan
  const [draft, setDraft] = useState(filters);
  const dirty = JSON.stringify(draft) !== JSON.stringify(filters);
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  function applyFilters(input = draft) {
    // cuma satu tanggal diisi: tampilkan hari itu saja
    const next = { ...input };
    if (next.from && !next.to) next.to = next.from;
    if (next.to && !next.from) next.from = next.to;
    if (next.from && next.to && next.from > next.to) {
      setError(t('Tanggal awal tidak boleh setelah tanggal akhir'));
      return;
    }
    setError('');
    setPage(0);
    setDraft(next);
    setFilters(next);
  }

  function quickRange(days) {
    applyFilters({ ...draft, from: todayWib(-days), to: todayWib() });
  }

  function describeFilters() {
    const parts = [`${t('toko')} ${storeLabel}`];
    const prod = products.find((p) => String(p.id) === String(filters.productId));
    if (prod) parts.push(`${t('barang')} ${prod.name}`);
    if (filters.type) parts.push(`${t('jenis')} ${t(MOVEMENT_TYPES[filters.type]?.label)}`);
    const u = users.find((x) => String(x.id) === String(filters.userId));
    if (u) parts.push(`${t('staff')} ${u.fullName}`);
    const fmtDay = (v) => new Intl.DateTimeFormat(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${v}T00:00:00`));
    if (filters.from && filters.from === filters.to) parts.push(t('tanggal {date}', { date: fmtDay(filters.from) }));
    else if (filters.from || filters.to)
      parts.push(t('tanggal {from} sampai {to}', { from: filters.from ? fmtDay(filters.from) : t('awal'), to: filters.to ? fmtDay(filters.to) : t('hari ini') }));
    return parts.join(', ');
  }

  async function runExport(format) {
    const rows = await api('/api/movements/export', { params: { ...filters, storeId } });
    if (rows.length === 0) throw new Error(t('Tidak ada transaksi untuk diexport'));
    const { exportMovements } = await import('../reports.js');
    await exportMovements(rows, format, describeFilters());
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('Riwayat stok')}</h1>
          <p className="muted">{t('Semua perubahan stok beserta siapa yang mencatat.')}</p>
        </div>
        <ExportButtons run={runExport} />
      </div>

      {error && <div className="alert error">{error}</div>}

      {isAdmin && <PendingCorrections items={pending} onChanged={refresh} />}

      <div className="card filters">
        <label className="field">
          <span>{t('Barang')}</span>
          <Select value={draft.productId} onChange={set('productId')}>
            <option value="">{t('Semua barang')}</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </Select>
        </label>
        <label className="field">
          <span>{t('Jenis')}</span>
          <Select value={draft.type} onChange={set('type')}>
            <option value="">{t('Semua jenis')}</option>
            {Object.entries(MOVEMENT_TYPES).map(([k, mt]) => (
              <option key={k} value={k}>
                {t(mt.label)}
              </option>
            ))}
          </Select>
        </label>
        {isAdmin && (
          <label className="field">
            <span>{t('Staff')}</span>
            <Select value={draft.userId} onChange={set('userId')}>
              <option value="">{t('Semua staff')}</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </Select>
          </label>
        )}
        <label className="field">
          <span>{t('Dari tanggal')}</span>
          <DateInput value={draft.from} onChange={set('from')} />
        </label>
        <label className="field">
          <span>{t('Sampai tanggal')}</span>
          <DateInput value={draft.to} onChange={set('to')} />
        </label>
        <div className="quick">
          <button className="btn small ghost" onClick={() => quickRange(0)}>
            {t('Hari ini')}
          </button>
          <button className="btn small ghost" onClick={() => quickRange(6)}>
            {t('7 hari')}
          </button>
          <button className="btn small ghost" onClick={() => quickRange(29)}>
            {t('30 hari')}
          </button>
          <button className="btn small ghost" onClick={() => applyFilters({ productId: '', type: '', userId: '', from: '', to: '' })}>
            {t('Reset')}
          </button>
          <button className={`btn primary apply-btn ${dirty ? 'pulse' : ''}`} onClick={() => applyFilters()} disabled={!dirty}>
            <Icon name="filter" size={16} /> {t('Terapkan filter')}
          </button>
        </div>
      </div>

      {data && Object.values(filters).some(Boolean) && (
        <p className="filter-summary">
          {t('Menampilkan {n} transaksi untuk {what}', { n: fmtNumber(data.totalItems), what: describeFilters() })}
        </p>
      )}

      <div className="card flush">
        <ul className="m-list">
          {!data && <li className="muted center">{t('Memuat…')}</li>}
          {data && data.items.length === 0 && <li className="muted center">{t('Belum ada transaksi untuk filter ini.')}</li>}
          {data &&
            data.items.map((m) => (
              <li key={m.id} className="clickable-row" onClick={() => setDetail(m.id)}>
                <ProductImage url={m.productImageUrl} alt="" />
                <div className="m-main">
                  <div className="m-top">
                    <strong>{m.productName}</strong>
                    <span className="m-qty">{fmtNumber(m.quantity)} pcs</span>
                  </div>
                  <div className="m-top">
                    <span className="badges">
                      <MovementBadge type={m.type} />
                      {statusPill(m)}
                    </span>
                    <small className="muted">{fmtDateTime(m.createdAt)}</small>
                  </div>
                  <small className="muted block">
                    {allStores && <>{m.storeName}. </>}
                    {t('Oleh {name}. Stok jadi gudang {g}, display {d}', { name: m.userName, g: fmtNumber(m.gudangAfter), d: fmtNumber(m.displayAfter) })}
                  </small>
                  {m.note && <small className="m-note">{m.note}</small>}
                </div>
                {(m.hasPhoto || canEdit(m)) && rowActions(m)}
              </li>
            ))}
        </ul>
        <div className="table-wrap desktop-only">
          <table>
            <thead>
              <tr>
                <th>{t('Waktu')}</th>
                <th>{t('Barang')}</th>
                <th>{t('Jenis')}</th>
                <th className="num">{t('Jumlah')}</th>
                <th className="num">{t('Gudang')}</th>
                <th className="num">{t('Display')}</th>
                {allStores && <th>{t('Toko')}</th>}
                <th>{t('Staff')}</th>
                <th>{t('Catatan')}</th>
                <th aria-label={t('Aksi')} />
              </tr>
            </thead>
            <tbody>
              {!data && (
                <tr>
                  <td colSpan={allStores ? 10 : 9} className="muted center">
                    {t('Memuat…')}
                  </td>
                </tr>
              )}
              {data && data.items.length === 0 && (
                <tr>
                  <td colSpan={allStores ? 10 : 9} className="muted center">
                    {t('Belum ada transaksi untuk filter ini.')}
                  </td>
                </tr>
              )}
              {data &&
                data.items.map((m) => (
                  <tr key={m.id} className="clickable-row" onClick={() => setDetail(m.id)} title={t('Lihat rincian')}>
                    <td className="nowrap">{fmtDateTime(m.createdAt)}</td>
                    <td>
                      <div className="with-thumb">
                        <ProductImage url={m.productImageUrl} alt="" className="thumb sm" />
                        <div>
                          <strong>{m.productName}</strong>
                          <small className="muted block mono">{m.productSku}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="badges">
                        <MovementBadge type={m.type} />
                        {statusPill(m)}
                      </span>
                    </td>
                    <td className="num">{fmtNumber(m.quantity)}</td>
                    <td className="num">{fmtNumber(m.gudangAfter)}</td>
                    <td className="num">{fmtNumber(m.displayAfter)}</td>
                    {allStores && <td className="nowrap">{m.storeName}</td>}
                    <td>{m.userName}</td>
                    <td className="note">{m.note || <span className="muted">-</span>}</td>
                    <td className="nowrap">{rowActions(m)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {data && data.totalPages > 1 && (
          <div className="pager">
            <button className="btn small ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
              {t('Sebelumnya')}
            </button>
            <span className="muted small">
              {t('Halaman {p} dari {total} ({n} transaksi)', { p: page + 1, total: data.totalPages, n: fmtNumber(data.totalItems) })}
            </span>
            <button className="btn small ghost" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>
              {t('Berikutnya')}
            </button>
          </div>
        )}
      </div>

      {fixing && (
        <CorrectionDialog
          movement={fixing}
          isAdmin={isAdmin}
          onClose={() => setFixing(null)}
          onDone={() => {
            setFixing(null);
            refresh();
          }}
        />
      )}
      {detail && (
        <MovementDetailDialog
          key={detail}
          id={detail}
          canEdit={canEdit}
          onEdit={(m) => {
            setDetail(null);
            setFixing(m);
          }}
          onProductHistory={(m) => {
            setDetail(null);
            applyFilters({ productId: String(m.productId), type: '', userId: '', from: '', to: '' });
          }}
          onClose={() => setDetail(null)}
        />
      )}
      {photo && <PhotoDialog movementId={photo.id} title={t('Bukti foto: {name}', { name: photo.productName })} onClose={() => setPhoto(null)} />}
    </>
  );
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
