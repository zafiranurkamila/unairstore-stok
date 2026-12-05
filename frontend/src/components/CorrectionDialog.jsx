import { useState } from 'react';
import Modal from './Modal.jsx';
import MovementBadge from './MovementBadge.jsx';
import { FieldError } from './FormBits.jsx';
import { api } from '../api.js';
import { useToast } from '../toast.jsx';
import { fmtDateTime, fmtNumber } from '../format.js';
import { t } from '../i18n.js';

/** Transaksi yang jumlahnya masih bisa dikoreksi. */
export function canFixQuantity(m) {
  return !['STOK_OPNAME', 'KOREKSI'].includes(m.type) && !m.corrected && m.correctionStatus !== 'PENDING';
}

/**
 * Ubah transaksi yang salah catat.
 * - Catatan: langsung tersimpan (tidak mengubah stok).
 * - Jumlah salah / batalkan: staff harus menunggu izin admin, admin langsung diterapkan.
 */
export default function CorrectionDialog({ movement: m, isAdmin, onClose, onDone }) {
  const toast = useToast();
  const fixable = canFixQuantity(m);
  const [mode, setMode] = useState(fixable ? 'qty' : 'note');
  const [qty, setQty] = useState(String(m.quantity));
  const [reason, setReason] = useState('');
  const [note, setNote] = useState(m.note || '');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function validate() {
    const e = {};
    if (mode === 'qty') {
      const n = Number(qty);
      if (qty === '') e.qty = t('Jumlah wajib diisi');
      else if (!Number.isInteger(n) || n < 1) e.qty = t('Jumlah harus bilangan bulat minimal 1');
      else if (n > 100000) e.qty = t('Jumlah terlalu besar');
      else if (n === m.quantity) e.qty = t('Jumlah baru sama dengan jumlah sebelumnya');
    }
    if (mode !== 'note' && !reason.trim()) e.reason = t('Alasan koreksi wajib diisi');
    return e;
  }

  async function submit(e) {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.values(v).some(Boolean)) return;
    setSaving(true);
    setError('');
    try {
      if (mode === 'note') {
        await api(`/api/movements/${m.id}/note`, { method: 'PATCH', body: { note: note.trim() || null } });
        toast.success(t('Catatan disimpan'));
      } else {
        await api(`/api/movements/${m.id}/corrections`, {
          method: 'POST',
          body: { newQuantity: mode === 'cancel' ? 0 : Number(qty), reason: reason.trim() },
        });
        toast.success(isAdmin ? t('Koreksi diterapkan, stok sudah diperbarui') : t('Permintaan koreksi dikirim. Tunggu izin admin ya.'));
      }
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  const modes = [
    { key: 'qty', label: t('Jumlah salah'), disabled: !fixable },
    { key: 'cancel', label: t('Batalkan'), disabled: !fixable },
    { key: 'note', label: t('Catatan saja'), disabled: false },
  ];

  return (
    <Modal title={t('Ubah transaksi')} onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        {error && <div className="alert error">{error}</div>}

        <div className="fix-summary">
          <strong>{m.productName}</strong>
          <div className="fix-meta">
            <MovementBadge type={m.type} />
            <span>{fmtNumber(m.quantity)} pcs</span>
            <span className="muted">{fmtDateTime(m.createdAt)}</span>
          </div>
        </div>

        <div className="segmented fix-modes" role="radiogroup" aria-label={t('Yang mau diubah')}>
          {modes.map((x) => (
            <button
              type="button"
              key={x.key}
              role="radio"
              aria-checked={mode === x.key}
              className={mode === x.key ? 'on' : ''}
              disabled={x.disabled}
              onClick={() => {
                setMode(x.key);
                setErrors({});
              }}
            >
              {x.label}
            </button>
          ))}
        </div>

        {!fixable && (
          <p className="muted small">
            {m.correctionStatus === 'PENDING'
              ? t('Jumlah transaksi ini sedang menunggu izin admin.')
              : m.corrected
                ? t('Jumlah transaksi ini sudah pernah dikoreksi.')
                : t('Stok opname dan koreksi tidak bisa diubah jumlahnya. Lakukan stok opname baru kalau perlu.')}
          </p>
        )}

        {mode === 'qty' && (
          <label className={`field ${errors.qty ? 'invalid' : ''}`}>
            <span>{t('Jumlah yang benar (pcs)')}</span>
            <input type="number" min="1" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
            <FieldError msg={errors.qty} />
          </label>
        )}
        {mode === 'cancel' && (
          <p className="alert warn">{t('Transaksi ini akan dibatalkan dan stoknya dikembalikan seperti sebelum dicatat.')}</p>
        )}
        {mode !== 'note' && (
          <>
            <label className={`field ${errors.reason ? 'invalid' : ''}`}>
              <span>{t('Alasan')}</span>
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder={t('mis. Salah ketik, harusnya 8 bukan 10')} />
              <FieldError msg={errors.reason} />
            </label>
            {!isAdmin && <p className="muted small">{t('Perubahan jumlah mempengaruhi stok, jadi perlu izin admin dulu sebelum diterapkan.')}</p>}
          </>
        )}
        {mode === 'note' && (
          <label className="field">
            <span>{t('Catatan')}</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
            <small className="hint">{t('Catatan tidak mengubah stok, jadi langsung tersimpan.')}</small>
          </label>
        )}

        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('Batal')}
          </button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? t('Menyimpan…') : mode === 'note' ? t('Simpan') : isAdmin ? t('Terapkan koreksi') : t('Kirim ke admin')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
