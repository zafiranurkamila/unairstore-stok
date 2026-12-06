import { Children, isValidElement, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import usePopover from './usePopover.js';
import { t } from '../i18n.js';

function textOf(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf(node.props.children);
  return '';
}

/**
 * Pengganti <select> bawaan browser supaya tampilannya sama di semua HP dan laptop.
 * Dipakai persis seperti <select>: isi dengan <option>, onChange menerima e.target.value.
 * Kalau pilihannya banyak, muncul kolom cari di atas daftar.
 */
export default function Select({ value, onChange, children, disabled = false, className = '', placeholder, ...rest }) {
  const options = useMemo(
    () =>
      Children.toArray(children)
        .filter((c) => isValidElement(c) && c.type === 'option')
        .map((c) => ({ value: String(c.props.value ?? textOf(c.props.children)), label: textOf(c.props.children), disabled: Boolean(c.props.disabled) })),
    [children]
  );
  const { open, setOpen, style, anchorRef, panelRef } = usePopover({ height: 320, minWidth: 200 });
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const listRef = useRef(null);
  const searchable = options.length > 8;

  const current = options.find((o) => o.value === String(value ?? ''));
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(Math.max(0, options.findIndex((o) => o.value === String(value ?? ''))));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // pilihan yang aktif selalu kelihatan di daftar
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function pick(o) {
    if (o.disabled) return;
    setOpen(false);
    anchorRef.current?.focus();
    if (o.value !== String(value ?? '')) onChange?.({ target: { value: o.value, type: 'select-one' } });
  }

  function onKey(e) {
    if (disabled) return;
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(shown.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (shown[active]) pick(shown[active]);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <>
      <button
        type="button"
        ref={anchorRef}
        className={`select-btn ${open ? 'open' : ''} ${current ? '' : 'empty'} ${className}`}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onKey}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        {...rest}
      >
        <span className="select-value">{current ? current.label : placeholder || t('Pilih')}</span>
        <svg className="select-caret" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open &&
        style &&
        createPortal(
          <div className="select-pop" ref={panelRef} style={style} onKeyDown={onKey}>
            {searchable && (
              <label className="select-search">
                <Icon name="search" size={16} />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  placeholder={t('Cari…')}
                />
              </label>
            )}
            <ul className="select-list" role="listbox" ref={listRef}>
              {shown.length === 0 && <li className="select-none">{t('Tidak ditemukan')}</li>}
              {shown.map((o, i) => {
                const on = o.value === String(value ?? '');
                return (
                  <li
                    key={o.value + i}
                    role="option"
                    aria-selected={on}
                    aria-disabled={o.disabled}
                    className={`${on ? 'on' : ''} ${i === active ? 'active' : ''} ${o.disabled ? 'disabled' : ''}`}
                    onPointerEnter={() => setActive(i)}
                    onClick={() => pick(o)}
                  >
                    <span>{o.label}</span>
                    {on && <Icon name="check" size={16} />}
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body
        )}
    </>
  );
}
