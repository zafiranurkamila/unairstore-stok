import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { useStore } from '../store.jsx';
import { t } from '../i18n.js';

/** Pilihan toko di header. Staff hanya melihat nama tokonya sendiri. */
export default function StoreSwitcher({ compact = false }) {
  const { stores, storeId, storeLabel, canSwitch, setStoreId } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!canSwitch) {
    return (
      <span className={`store-switch static ${compact ? 'compact' : ''}`}>
        <Icon name="store" size={16} />
        <span>{storeLabel}</span>
      </span>
    );
  }

  const options = [{ id: '', name: t('Semua toko'), hint: t('Gabungan semua toko') }, ...stores];
  const pick = (id) => {
    setStoreId(String(id));
    setOpen(false);
  };

  return (
    <div className={`store-switch-wrap ${compact ? 'compact' : ''}`} ref={ref}>
      <button
        type="button"
        className={`store-switch ${open ? 'open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('Pilih toko')}
      >
        <Icon name="store" size={16} />
        <span className="store-switch-label">{storeLabel}</span>
        <svg className="store-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul className="store-menu" role="listbox" aria-label={t('Pilih toko')}>
          {options.map((s) => {
            const on = String(s.id) === String(storeId);
            return (
              <li key={s.id || 'all'}>
                <button type="button" role="option" aria-selected={on} className={on ? 'on' : ''} onClick={() => pick(s.id)}>
                  <span className="store-menu-icon">
                    <Icon name={s.id === '' ? 'grid' : 'store'} size={16} />
                  </span>
                  <span className="store-menu-text">
                    <strong>{s.name}</strong>
                    {s.hint && <small>{s.hint}</small>}
                  </span>
                  {on && <Icon name="check" size={16} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
