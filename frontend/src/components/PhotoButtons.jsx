import Icon from './Icon.jsx';
import { t } from '../i18n.js';

/**
 * Dua cara ambil foto: langsung dari kamera HP (foto di tempat) atau pilih dari galeri.
 * Di laptop tombol kamera disembunyikan karena browser hanya membuka pilih file.
 */
export default function PhotoButtons({ onPick, hasPhoto = false }) {
  return (
    <span className="photo-buttons">
      <label className="btn small primary touch-only">
        <Icon name="camera" size={16} /> {hasPhoto ? t('Foto ulang') : t('Ambil foto')}
        <input className="file-input" type="file" accept="image/*" capture="environment" onChange={onPick} />
      </label>
      <label className="btn small">
        <Icon name="image" size={16} /> {hasPhoto ? t('Ganti dari galeri') : t('Pilih dari galeri')}
        <input className="file-input" type="file" accept="image/*" onChange={onPick} />
      </label>
    </span>
  );
}
