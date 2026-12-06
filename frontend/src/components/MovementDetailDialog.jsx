import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';
import Icon from './Icon.jsx';
import MovementBadge from './MovementBadge.jsx';
import ProductImage from './ProductImage.jsx';
import { api, apiBlobUrl } from '../api.js';
import { fmtDateTime, fmtNumber } from '../format.js';
import { t } from '../i18n.js';

const STATUS = {
  PENDING: { label: 'Menunggu izin admin', cls: 'warn' },
  APPROVED: { label: 'Disetujui', cls: 'ok' },
  REJECTED: { label: 'Ditolak', cls: 'danger' },
};

/** Rincian satu transaksi: siapa, kapan, di mana, stok setelahnya, foto, dan riwayat koreksinya. */
export default function MovementDetailDialog({ id, canEdit, onEdit, onProductHistory, onClose }) {
  const [currentId, setCurrentId] = useState(id);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    setError('');
    api(`/api/movements/${currentId}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [currentId]);

  const m = data?.movement;

  return (
    <Modal title={t('Rincian transaksi')} onClose={onClose}>
      {error && <div className="alert error">{error}</div>}
      {!error && !m && <p className="muted center">{t('Memuat…')}</p>}
      {m && (
        <div className="mv-detail">
          <div className="mv-head">
            <ProductImage url={m.productImageUrl} alt="" className="thumb" />
            <div className="mv-head-text">
              <strong>{m.productName}</strong>
              <small className="muted mono">{m.productSku}</small>
              <span className="badges">
                <MovementBadge type={m.type} />
                {m.corrected && <span className="pill">{t('Sudah dikoreksi')}</span>}
              </span>
            </div>
            <div className="mv-qty">
              <strong>{fmtNumber(m.quantity)}</strong>
              <small>pcs</small>
            </div>
          </div>

          <dl className="mv-facts">
            <dt>{t('Waktu')}</dt>
            <dd>{fmtDateTime(m.createdAt)}</dd>
            <dt>{t('Toko')}</dt>
            <dd>{m.storeName}</dd>
            <dt>{t('Dicatat oleh')}</dt>
            <dd>{m.userName}</dd>
            <dt>{t('Stok setelahnya')}</dt>
            <dd>{t('Gudang {g}, display {d}', { g: fmtNumber(m.gudangAfter), d: fmtNumber(m.displayAfter) })}</dd>
            <dt>{t('Catatan')}</dt>
            <dd>{m.note || <span className="muted">-</span>}</dd>
          </dl>

          {m.hasPhoto && <ProofPhoto movementId={m.id} />}

          {data.original && (
            <section className="mv-section">
              <h3>{t('Transaksi yang diperbaiki')}</h3>
              <LinkedMove m={data.original} onOpen={() => setCurrentId(data.original.id)} />
            </section>
          )}

          {data.fixes.length > 0 && (
            <section className="mv-section">
              <h3>{t('Koreksi untuk transaksi ini')}</h3>
              {data.fixes.map((f) => (
                <LinkedMove key={f.id} m={f} onOpen={() => setCurrentId(f.id)} />
              ))}
            </section>
          )}

          {data.corrections.length > 0 && (
            <section className="mv-section">
              <h3>{t('Riwayat permintaan koreksi')}</h3>
              <ul className="mv-timeline">
                {data.corrections.map((c) => {
                  const st = STATUS[c.status] || STATUS.PENDING;
                  return (
                    <li key={c.id}>
                      <div className="m-top">
                        <strong>
                          {c.newQuantity === 0
                            ? t('Batalkan transaksi')
                            : t('{a} jadi {b} pcs', { a: fmtNumber(c.oldQuantity), b: fmtNumber(c.newQuantity) })}
                        </strong>
                        <span className={`pill ${st.cls}`}>{t(st.label)}</span>
                      </div>
                      <small className="muted block">
                        {t('Diminta {name}, {time}', { name: c.requestedByName, time: fmtDateTime(c.createdAt) })}
                      </small>
                      {c.reason && <small className="m-note">{c.reason}</small>}
                      {c.reviewedByName && (
                        <small className="muted block">
                          {t('Diputuskan {name}, {time}', { name: c.reviewedByName, time: fmtDateTime(c.reviewedAt) })}
                          {c.reviewNote ? `. ${c.reviewNote}` : ''}
                        </small>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <div className="form-actions">
            <button type="button" className="btn ghost" onClick={() => onProductHistory(m)}>
              {t('Riwayat barang ini')}
            </button>
            {canEdit(m) && (
              <button type="button" className="btn primary" onClick={() => onEdit(m)}>
                <Icon name="edit" size={16} /> {t('Ubah transaksi')}
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function LinkedMove({ m, onOpen }) {
  return (
    <button type="button" className="mv-link" onClick={onOpen}>
      <MovementBadge type={m.type} />
      <span>
        {fmtNumber(m.quantity)} pcs, {fmtDateTime(m.createdAt)}
      </span>
      <Icon name="chevron-right" size={16} />
    </button>
  );
}

function ProofPhoto({ movementId }) {
  const [src, setSrc] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let url = null;
    let cancelled = false;
    apiBlobUrl(`/api/movements/${movementId}/photo`)
      .then((u) => {
        url = u;
        if (cancelled) URL.revokeObjectURL(u);
        else setSrc(u);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [movementId]);
  return (
    <section className="mv-section">
      <h3>{t('Bukti foto')}</h3>
      {error && <p className="muted small">{error}</p>}
      {!error && !src && <p className="muted small">{t('Memuat…')}</p>}
      {src && (
        <a href={src} target="_blank" rel="noreferrer">
          <img className="proof-img" src={src} alt={t('Bukti foto')} />
        </a>
      )}
    </section>
  );
}
