import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Icon from './Icon.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', icon: 'home', end: true },
  { to: '/catat', label: 'Catat Stok', icon: 'plus' },
  { to: '/barang', label: 'Barang', icon: 'box' },
  { to: '/riwayat', label: 'Riwayat', icon: 'list' },
  { to: '/staff', label: 'Staff', icon: 'users', admin: true },
];

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const items = NAV.filter((n) => !n.admin || isAdmin);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="box" />
          </span>
          <div>
            <strong>Stok Unair Store</strong>
            <small>Sistem informasi stok</small>
          </div>
        </div>
        <nav className="side-nav">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              <Icon name={n.icon} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="side-user">
          <NavLink to="/akun" className="user-chip">
            <span className="avatar">{user.fullName.charAt(0).toUpperCase()}</span>
            <span>
              <strong>{user.fullName}</strong>
              <small>{user.role === 'ADMIN' ? 'Admin' : 'Staff'}</small>
            </span>
          </NavLink>
          <button className="btn ghost small" onClick={() => setConfirmLogout(true)}>
            Keluar
          </button>
        </div>
      </aside>

      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Icon name="box" />
          </span>
          <strong>Stok Unair Store</strong>
        </div>
        <NavLink to="/akun" className="avatar" aria-label="Akun saya">
          {user.fullName.charAt(0).toUpperCase()}
        </NavLink>
      </header>

      <main className="content">
        <Outlet />
      </main>

      <nav className="bottom-nav">
        {items.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}>
            <Icon name={n.icon} />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>

      {confirmLogout && (
        <ConfirmDialog
          title="Keluar dari akun?"
          message={`Kamu akan keluar dari akun ${user.fullName}. Data yang sudah disimpan tetap aman.`}
          confirmText="Ya, keluar"
          danger
          onConfirm={logout}
          onClose={() => setConfirmLogout(false)}
        />
      )}
    </div>
  );
}
