import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import NotificationBell from './NotificationBell.jsx';
import StoreSwitcher from './StoreSwitcher.jsx';
import Avatar from './Avatar.jsx';
import { useAuth } from '../auth.jsx';
import Icon from './Icon.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { dateLocale, t } from '../i18n.js';

const NAV = [
  { to: '/', label: 'Dashboard', icon: 'home', end: true },
  { to: '/catat', label: 'Catat Stok', short: 'Catat', icon: 'plus' },
  { to: '/barang', label: 'Barang', icon: 'box' },
  { to: '/riwayat', label: 'Riwayat', icon: 'clock' },
  { to: '/staff', label: 'Staff', icon: 'users', admin: true },
];

function greeting() {
  const h = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(new Date())
  );
  if (h < 11) return t('Selamat pagi');
  if (h < 15) return t('Selamat siang');
  if (h < 18) return t('Selamat sore');
  return t('Selamat malam');
}

function today() {
  return new Intl.DateTimeFormat(dateLocale(), {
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
        <small>{t('Sistem stok barang')}</small>
      </div>
    </div>
  );
}

/** Tombol akun di header: buka menu Profil, Pengaturan, dan Keluar. */
function AccountMenu({ chip = false, onLogout, children }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="account-menu" ref={ref}>
      <button
        type="button"
        className={chip ? 'user-chip' : 'avatar-link'}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('Menu akun')}
      >
        {children}
      </button>
      {open && (
        <div className="account-pop" role="menu">
          <div className="account-pop-head">
            <strong>{user.fullName}</strong>
            <small>
              {user.role === 'ADMIN' ? t('Admin') : t('Staff')}
              {user.storeName ? `, ${user.storeName}` : ''}
            </small>
          </div>
          <Link to="/profil" role="menuitem">
            <Icon name="user" size={18} /> {t('Profil saya')}
          </Link>
          <Link to="/pengaturan" role="menuitem">
            <Icon name="settings" size={18} /> {t('Pengaturan')}
          </Link>
          <button
            type="button"
            role="menuitem"
            className="danger"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            <Icon name="logout" size={18} /> {t('Keluar')}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const items = NAV.filter((n) => !n.admin || isAdmin);
  const roleLabel = user.role === 'ADMIN' ? t('Admin') : t('Staff');
  // di halaman Pengaturan sudah ada tombol keluar, jadi header cukup notifikasi
  const { pathname } = useLocation();
  const onSettings = ['/pengaturan', '/akun'].includes(pathname);

  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <div className="nav-label">{t('Menu')}</div>
        <nav className="side-nav">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              <Icon name={n.icon} />
              {t(n.label)}
            </NavLink>
          ))}
        </nav>
        <nav className="side-nav side-bottom">
          <NavLink to="/pengaturan">
            <Icon name="settings" />
            {t('Pengaturan')}
          </NavLink>
          <button type="button" className="side-logout" onClick={() => setConfirmLogout(true)}>
            <Icon name="logout" />
            {t('Keluar')}
          </button>
        </nav>
      </aside>

      <header className="topbar">
        <Brand />
        <div className="header-right">
          <NotificationBell />
          {!onSettings && (
            <AccountMenu onLogout={() => setConfirmLogout(true)}>
              <Avatar role={user.role} size={34} />
            </AccountMenu>
          )}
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
            <StoreSwitcher />
            <NotificationBell />
            {!onSettings && (
              <AccountMenu chip onLogout={() => setConfirmLogout(true)}>
                <Avatar role={user.role} />
                <span>
                  <strong>{user.fullName}</strong>
                  <small>{roleLabel}</small>
                </span>
              </AccountMenu>
            )}
          </div>
        </header>
        <div className="mobile-store">
          <StoreSwitcher compact />
        </div>
        <main className="content">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav">
        {items.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}>
            <Icon name={n.icon} />
            <span>{t(n.short || n.label)}</span>
          </NavLink>
        ))}
      </nav>

      {confirmLogout && (
        <ConfirmDialog
          title={t('Keluar dari akun?')}
          message={t('Kamu akan keluar dari akun {name}. Data yang sudah disimpan tetap aman.', { name: user.fullName })}
          confirmText={t('Ya, keluar')}
          danger
          onConfirm={logout}
          onClose={() => setConfirmLogout(false)}
        />
      )}
    </div>
  );
}
