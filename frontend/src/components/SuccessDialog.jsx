import { useEffect } from 'react';
import Icon from './Icon.jsx';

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
        <span className="success-mark" aria-hidden="true">
          <Icon name="check" size={28} />
        </span>
        <h2>{title}</h2>
        <div className="success-body">{children}</div>
        <button type="button" className="btn primary block" onClick={onClose} autoFocus>
          Oke
        </button>
      </div>
    </div>
  );
}
