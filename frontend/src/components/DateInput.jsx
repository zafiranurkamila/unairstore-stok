import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import usePopover from './usePopover.js';
import { todayWib } from '../format.js';
import { dateLocale, t } from '../i18n.js';

const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

function parse(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null;
}

function Chevron({ dir }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6'} />
    </svg>
  );
}

/** Pengganti <input type="date"> dengan kalender bertema web. Nilai tetap format YYYY-MM-DD. */
export default function DateInput({ value, onChange, min, max, placeholder, ...rest }) {
  const { open, setOpen, style, anchorRef, panelRef } = usePopover({ height: 380, minWidth: 290 });
  const today = todayWib();
  const sel = parse(value);
  const base = sel || parse(today);
  const [view, setView] = useState({ y: base.y, m: base.m });

  useEffect(() => {
    if (open) setView({ y: base.y, m: base.m });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const locale = dateLocale();
  const label = sel
    ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(sel.y, sel.m, sel.d))
    : placeholder || t('Pilih tanggal');
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(view.y, view.m, 1));
  // nama hari mulai Senin
  const dayNames = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2024, 0, 1 + i)).slice(0, 3)
  );

  const first = new Date(view.y, view.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const emit = (v) => onChange?.({ target: { value: v, type: 'date' } });
  const shift = (n) =>
    setView((v) => {
      const d = new Date(v.y, v.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  const blocked = (v) => Boolean(v) && ((min && v < min) || (max && v > max));

  function pick(v) {
    if (blocked(v)) return;
    emit(v);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        ref={anchorRef}
        className={`select-btn date-btn ${open ? 'open' : ''} ${sel ? '' : 'empty'}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        {...rest}
      >
        <Icon name="calendar" size={16} />
        <span className="select-value">{label}</span>
      </button>
      {open &&
        style &&
        createPortal(
          <div
            className="select-pop cal-pop"
            ref={panelRef}
            style={{ ...style, maxHeight: 'none' }}
            role="dialog"
            aria-label={t('Pilih tanggal')}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setOpen(false);
              }
            }}
          >
            <div className="cal-head">
              <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label={t('Bulan sebelumnya')}>
                <Chevron dir="left" />
              </button>
              <strong>{monthLabel}</strong>
              <button type="button" className="icon-btn" onClick={() => shift(1)} aria-label={t('Bulan berikutnya')}>
                <Chevron dir="right" />
              </button>
            </div>
            <div className="cal-grid">
              {dayNames.map((n) => (
                <span key={n} className="cal-dow">
                  {n}
                </span>
              ))}
              {cells.map((d, i) => {
                if (!d) return <span key={`e${i}`} />;
                const v = iso(view.y, view.m, d);
                const cls = [v === value ? 'on' : '', v === today ? 'today' : '', blocked(v) ? 'off' : ''].join(' ');
                return (
                  <button type="button" key={v} className={`cal-day ${cls}`} onClick={() => pick(v)} disabled={blocked(v)}>
                    {d}
                  </button>
                );
              })}
            </div>
            <div className="cal-foot">
              <button type="button" className="btn small ghost" onClick={() => pick('')} disabled={!value}>
                {t('Hapus')}
              </button>
              <button type="button" className="btn small" onClick={() => pick(today)} disabled={blocked(today)}>
                {t('Hari ini')}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
