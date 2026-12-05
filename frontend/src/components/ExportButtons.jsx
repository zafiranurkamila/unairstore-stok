import { useState } from 'react';
import Icon from './Icon.jsx';
import { useToast } from '../toast.jsx';

/** Dua tombol export: Excel (.xlsx) dan PDF. run(format) mengerjakan pembuatan file. */
export default function ExportButtons({ run, disabled }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');

  async function go(format) {
    setBusy(format);
    try {
      await run(format);
      toast.success(format === 'pdf' ? 'File PDF berhasil diunduh' : 'File Excel berhasil diunduh');
    } catch (e) {
      toast.error(e.message || 'Gagal membuat file');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="export-buttons">
      <button className="btn" onClick={() => go('xlsx')} disabled={disabled || Boolean(busy)}>
        {busy === 'xlsx' ? <span className="spinner" /> : <Icon name="download" size={16} />} Excel
      </button>
      <button className="btn" onClick={() => go('pdf')} disabled={disabled || Boolean(busy)}>
        {busy === 'pdf' ? <span className="spinner" /> : <Icon name="download" size={16} />} PDF
      </button>
    </div>
  );
}
