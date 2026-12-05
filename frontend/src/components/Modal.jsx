import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { t } from '../i18n.js';

export default function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    // kalau ada dialog bertumpuk, Esc hanya menutup yang paling atas
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const all = document.querySelectorAll('.modal-backdrop');
      if (all[all.length - 1] === ref.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" ref={ref} onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t('Tutup')}>
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
