import { useState } from 'react';
import { api } from '../api.js';
import { useToast } from '../toast.jsx';
import { fmtDateTime, fmtNumber } from '../format.js';
import { t } from '../i18n.js';
import Modal from './Modal.jsx';
import MovementBadge from './MovementBadge.jsx';
import ProductImage from './ProductImage.jsx';

/** Admin: daftar permintaan koreksi dari staff yang menunggu izin. */
export default function PendingCorrections({ items, onChanged }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectNote, setRejectNote] = useState('');

  if (!items || items.length === 0) return null;

  async function approve(c) {
    setBusy(c.id);
    try {
      await api(`/api/corrections/${c.id}/approve`, { method: 'POST', body: {} });
      toast.success(t('Koreksi disetujui, stok sudah diperbarui'));
      onChanged();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function reject(e) {
    e.preventDefault();
    const c = rejecting;
    setBusy(c.id);
    try {
      await api(`/api/corrections/${c.id}/reject`, { method: 'POST', body: { note: rejectNote.trim() || null } });
      toast.success(t('Permintaan koreksi ditolak'));
      setRejecting(null);
      setRejectNote('');
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="card pending-card">
      <h2>
        {t('Permintaan koreksi')} <span className="dot-count static">{items.length}</span>
      </h2>
      <p className="muted small">{t('Staff minta izin mengubah transaksi yang salah catat. Stok baru berubah setelah kamu setujui.')}</p>
      <ul className="pending-list">
        {items.map((c) => (
          <li key={c.id}>
            <ProductImage url={c.productImageUrl} alt="" className="thumb sm" />
            <div className="pending-main">
              <strong>{c.productName}</strong>
              <div className="fix-meta">
                <MovementBadge type={c.type} />
                <span>
                  {c.newQuantity === 0
                    ? t('{old} pcs dibatalkan', { old: fmtNumber(c.oldQuantity) })
                    : t('{old} jadi {new} pcs', { old: fmtNumber(c.oldQuantity), new: fmtNumber(c.newQuantity) })}
                </span>
              </div>
              <small className="muted block">
                {t('Diajukan {name}, {time}', { name: c.requestedByName, time: fmtDateTime(c.createdAt) })}
              </small>
              <small className="m-note">
                {t('Alasan')}: {c.reason}
              </small>
            </div>
            <div className="pending-actions">
              <button className="btn small ghost" disabled={busy === c.id} onClick={() => setRejecting(c)}>
                {t('Tolak')}
              </button>
              <button className="btn small primary" disabled={busy === c.id} onClick={() => approve(c)}>
                {t('Setujui')}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {rejecting && (
        <Modal title={t('Tolak permintaan koreksi?')} onClose={() => setRejecting(null)}>
          <form className="form" onSubmit={reject}>
            <p className="confirm-msg">
              {t('Transaksi {name} tetap seperti semula. Staff akan melihat bahwa permintaannya ditolak.', { name: rejecting.productName })}
            </p>
            <label className="field">
              <span>
                {t('Alasan ditolak')} <span className="muted">{t('(opsional)')}</span>
              </span>
              <input value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} maxLength={200} />
            </label>
            <div className="form-actions">
              <button type="button" className="btn ghost" onClick={() => setRejecting(null)}>
                {t('Batal')}
              </button>
              <button type="submit" className="btn danger" disabled={busy === rejecting.id}>
                {t('Ya, tolak')}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
