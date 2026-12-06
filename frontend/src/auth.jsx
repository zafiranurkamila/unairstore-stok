import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';
import { useToast } from './toast.jsx';
import { t } from './i18n.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));

  const toast = useToast();

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  /** Keluar atas permintaan pengguna (dengan notifikasi). */
  const signOut = useCallback(() => {
    logout();
    toast.success(t('Kamu berhasil keluar. Sampai jumpa!'));
  }, [logout, toast]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (getToken()) toast.error(t('Sesi login sudah habis, silakan masuk lagi'));
      logout();
    });
    if (!getToken()) return;
    api('/api/auth/me')
      .then(setUser)
      .catch(() => logout())
      .finally(() => setChecking(false));
  }, [logout, toast]);

  const login = useCallback(async (username, password) => {
    const res = await api('/api/auth/login', { method: 'POST', body: { username, password } });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const value = useMemo(
    () => ({ user, checking, login, logout: signOut, updateUser: setUser, isAdmin: user?.role === 'ADMIN', isCentralAdmin: user?.role === 'ADMIN' && !user?.storeId }),
    [user, checking, login, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
