import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import Avatar from './Avatar.jsx';
import { useAuth } from '../auth.jsx';
import Icon from './Icon.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', icon: 'home', end: true },
  { to: '/catat', label: 'Catat Stok', icon: 'plus' },
  { to: '/barang', label: 'Barang', icon: 'box' },
  { to: '/riwayat', label: 'Riwayat', icon: 'clock' },
  { to: '/staff', label: 'Staff', icon: 'users', admin: true },
];

function greeting() {
  const h = Number(
    new Intl.DateTimeFormat('id-ID', { hour: 'numeric', hour12: false, timeZone: 'Asia/Jakarta' }).format(new Date())
  );
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function today() {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true">
        <Icon name="box" size={22} />
      </span>
      <div>
        <strong>Unair Store</strong>
        <small>Sistem stok barang</small>
      </div>
    </div>
  );
}

function LowStockBell({ count }) {
  const label = count > 0 ? `${count} barang stok menipis` : 'Tidak ada stok menipis';
  return (
    <Link to="/barang?status=menipis" className="icon-circle" aria-label={label} title={label}>
      <Icon name="bell" size={19} />
      {count > 0 && <span className="dot-count">{count > 99 ? '99+' : count}</span>}
    </Link>
  );
}

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const items = NAV.filter((n) => !n.admin || isAdmin);
  const location = useLocation();
  const [lowCount, setLowCount] = useState(0);

  // jumlah barang stok menipis untuk ikon lonceng, diperbarui setiap pindah halaman
  useEffect(() => {
    api('/api/products')
      .then((list) => setLowCount(list.filter((p) => p.lowStock).length))
      .catch(() => {});
  }, [location.pathname]);
  const roleLabel = user.role === 'ADMIN' ? 'Admin' : 'Staff';

  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <div className="nav-label">Menu</div>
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
            <Avatar role={user.role} />
            <span>
              <strong>{user.fullName}</strong>
              <small>{roleLabel}</small>
            </span>
          </NavLink>
          <button className="logout-btn" onClick={() => setConfirmLogout(true)} aria-label="Keluar" title="Keluar">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>

      <header className="topbar">
        <Brand />
        <div className="header-right">
          <LowStockBell count={lowCount} />
          <NavLink to="/akun" aria-label="Akun saya" className="avatar-link">
            <Avatar role={user.role} size={34} />
          </NavLink>
        </div>
      </header>

      <div className="main">
        <header className="header">
          <div className="header-greet">
            <strong>
              {greeting()}, {user.fullName.split(' ')[0]}
            </strong>
            <small>{today()}</small>
          </div>
          <div className="header-right">
            <LowStockBell count={lowCount} />
            <NavLink to="/akun" className="user-chip">
              <Avatar role={user.role} />
              <span>
                <strong>{user.fullName}</strong>
                <small>{roleLabel}</small>
              </span>
            </NavLink>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>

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
