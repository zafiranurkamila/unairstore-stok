import { useEffect } from 'react';
import Icon from './Icon.jsx';
import { t } from '../i18n.js';

/** Pemberitahuan berhasil di tengah layar, ditutup dengan tombol Oke. */
export default function SuccessDialog({ title, children, onClose }) {
  useEffect(() => {
    const onKey = (e) => (e.key === 'Escape' || e.key === 'Enter') && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal success-dialog" role="alertdialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
        <h2>
          <span className="success-mark" aria-hidden="true">
            <Icon name="check" size={16} />
          </span>
          {title}
        </h2>
        <div className="success-body">{children}</div>
        <div className="form-actions">
          <button type="button" className="btn primary" onClick={onClose} autoFocus>
            {t('Oke')}
          </button>
        </div>
      </div>
    </div>
  );
}
