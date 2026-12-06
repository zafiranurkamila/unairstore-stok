import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { StoreProvider } from './store.jsx';
import { t } from './i18n.js';
import Layout from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ProductsPage from './pages/ProductsPage.jsx';
import LabelPage from './pages/LabelPage.jsx';
import RecordPage from './pages/RecordPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import StaffPage from './pages/StaffPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import AccountPage from './pages/AccountPage.jsx';

function RequireAuth({ children, adminOnly = false }) {
  const { user, checking, isAdmin } = useAuth();
  if (checking) return <div className="center-screen">{t('Memuat…')}</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <StoreProvider>
              <Layout />
            </StoreProvider>
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="barang" element={<ProductsPage />} />
        <Route path="catat" element={<RecordPage />} />
        <Route path="label" element={<LabelPage />} />
        <Route path="riwayat" element={<HistoryPage />} />
        <Route path="akun" element={<AccountPage />} />
        <Route path="pengaturan" element={<AccountPage />} />
        <Route path="profil" element={<ProfilePage />} />
        <Route
          path="staff"
          element={
            <RequireAuth adminOnly>
              <StaffPage />
            </RequireAuth>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
