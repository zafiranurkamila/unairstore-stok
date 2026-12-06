import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Posisi panel melayang (dropdown, kalender) di bawah tombolnya.
 * Panel dirender lewat portal ke body supaya tidak terpotong modal atau tabel,
 * lalu dibuka ke atas kalau ruang di bawah tidak cukup.
 */
export default function usePopover({ height = 300, minWidth = 0 } = {}) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState(null);
  const anchorRef = useRef(null);
  const panelRef = useRef(null);

  const place = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(r.width, minWidth), vw - 16);
    const left = Math.min(Math.max(8, r.left), vw - width - 8);
    const below = vh - r.bottom - 8;
    const above = r.top - 8;
    const up = below < Math.min(height, 220) && above > below;
    const maxHeight = Math.max(160, Math.min(height, (up ? above : below) - 6));
    setStyle(
      up
        ? { position: 'fixed', left, width, bottom: vh - r.top + 6, maxHeight }
        : { position: 'fixed', left, width, top: r.bottom + 6, maxHeight }
    );
  }, [height, minWidth]);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (anchorRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onScroll = (e) => {
      if (panelRef.current?.contains(e.target)) return;
      place();
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, place]);

  return { open, setOpen, style, anchorRef, panelRef };
}
