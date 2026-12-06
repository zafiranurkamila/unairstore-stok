import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';
import { t } from './i18n.js';

// Toko yang sedang dilihat. Staff selalu tokonya sendiri; admin bisa pilih satu toko atau semua toko ('').
const StoreContext = createContext(null);
const KEY = 'stok_store';

export function StoreProvider({ children }) {
  const { user, isAdmin } = useAuth();
  const [stores, setStores] = useState([]);
  const [picked, setPicked] = useState(() => {
    try {
      return localStorage.getItem(KEY) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    api('/api/stores').then(setStores).catch(() => {});
  }, []);

  const value = useMemo(() => {
    // akun semua toko bebas memilih toko, akun satu toko (staff atau admin toko) tetap di tokonya
    const free = !user?.storeId;
    const storeId = free ? picked : String(user.storeId);
    const current = stores.find((s) => String(s.id) === String(storeId));
    return {
      stores,
      storeId, // '' = semua toko
      store: current || null,
      storeLabel: current ? current.name : t('Semua toko'),
      canSwitch: free,
      setStoreId(id) {
        setPicked(String(id ?? ''));
        try {
          localStorage.setItem(KEY, String(id ?? ''));
        } catch {
          /* abaikan */
        }
      },
    };
  }, [stores, picked, isAdmin, user]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
