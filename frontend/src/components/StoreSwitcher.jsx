import Icon from './Icon.jsx';
import { useStore } from '../store.jsx';
import { t } from '../i18n.js';

/** Pilihan toko di header. Staff hanya melihat nama tokonya sendiri. */
export default function StoreSwitcher({ compact = false }) {
  const { stores, storeId, storeLabel, canSwitch, setStoreId } = useStore();
  if (!canSwitch) {
    return (
      <span className={`store-switch static ${compact ? 'compact' : ''}`}>
        <Icon name="store" size={16} />
        <span>{storeLabel}</span>
      </span>
    );
  }
  return (
    <label className={`store-switch ${compact ? 'compact' : ''}`}>
      <Icon name="store" size={16} />
      <select value={storeId} onChange={(e) => setStoreId(e.target.value)} aria-label={t('Pilih toko')}>
        <option value="">{t('Semua toko')}</option>
        {stores.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}
