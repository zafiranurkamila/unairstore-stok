import { useEffect, useState } from 'react';
import Modal from './Modal.jsx';
import { apiBlobUrl } from '../api.js';
import { t } from '../i18n.js';

/** Lihat bukti foto transaksi (diambil dengan login, tidak terbuka untuk umum). */
export default function PhotoDialog({ movementId, title, onClose }) {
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
    <Modal title={title || t('Bukti foto')} onClose={onClose}>
      {error && <div className="alert error">{error}</div>}
      {!error && !src && <p className="muted center">{t('Memuat…')}</p>}
      {src && <img className="proof-img" src={src} alt={t('Bukti foto')} />}
    </Modal>
  );
}
