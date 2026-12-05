import { useEffect, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import Icon from './Icon.jsx';
import { t } from '../i18n.js';

/**
 * Scan barcode / QR pakai kamera HP atau laptop.
 * onResult(text) dipanggil sekali begitu kode terbaca, lalu kamera dimatikan.
 * Bisa juga ketik kodenya manual (atau pakai alat scanner yang bekerja seperti keyboard).
 */
export default function ScanDialog({ title, onResult, onClose }) {
  const videoRef = useRef(null);
  const doneRef = useRef(false);
  const [status, setStatus] = useState('starting'); // starting | scanning | error
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');
  // simpan callback terbaru tanpa menyalakan ulang kamera
  const resultRef = useRef(onResult);
  resultRef.current = onResult;

  useEffect(() => {
    let controls = null;
    let cancelled = false;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        setError(t('Browser ini tidak bisa membuka kamera. Ketik kodenya di bawah.'));
        return;
      }
      try {
        // library scan hanya dimuat saat dibutuhkan
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (cancelled) return;
        const reader = new BrowserMultiFormatReader();
        controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } } },
          videoRef.current,
          (result) => {
            if (result && !doneRef.current) {
              doneRef.current = true;
              if (navigator.vibrate) navigator.vibrate(60);
              controls?.stop();
              resultRef.current(result.getText());
            }
          }
        );
        if (cancelled) controls.stop();
        else setStatus('scanning');
      } catch (e) {
        if (cancelled) return;
        setStatus('error');
        setError(
          e?.name === 'NotAllowedError'
            ? t('Izin kamera ditolak. Izinkan kamera di pengaturan browser, atau ketik kodenya di bawah.')
            : t('Kamera tidak bisa dibuka. Ketik kodenya di bawah.')
        );
      }
    }
    start();
    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, []);

  function submitManual(e) {
    e.preventDefault();
    if (manual.trim()) onResult(manual.trim());
  }

  return (
    <Modal title={title || t('Scan barang')} onClose={onClose}>
      <div className="scan">
        {status !== 'error' && (
          <div className="scan-view">
            <video ref={videoRef} muted playsInline />
            <span className="scan-frame" aria-hidden="true" />
            {status === 'starting' && <p className="scan-msg">{t('Membuka kamera…')}</p>}
          </div>
        )}
        {status === 'error' && <div className="alert error">{error}</div>}
        {status === 'scanning' && <p className="muted small center">{t('Arahkan kamera ke QR code atau barcode barang.')}</p>}

        <form className="scan-manual" onSubmit={submitManual}>
          <label className="search">
            <Icon name="search" size={18} />
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder={t('Atau ketik kode barang / barcode')}
              aria-label={t('Kode barang atau barcode')}
              autoFocus={status === 'error'}
            />
          </label>
          <button type="submit" className="btn">
            {t('Cari')}
          </button>
        </form>
      </div>
    </Modal>
  );
}
