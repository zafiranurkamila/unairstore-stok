import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { FieldError, PasswordInput, SubmitButton, hasErrors } from '../components/FormBits.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Avatar from '../components/Avatar.jsx';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { fmtNumber } from '../format.js';
import { getLang, setLang, t } from '../i18n.js';

/** Halaman Pengaturan: profil, bahasa, ganti password, dan keluar. */
export default function AccountPage() {
  const { user, logout, isAdmin } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const lang = getLang();

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('Pengaturan')}</h1>
          <p className="muted">{t('Atur akun dan tampilan aplikasi.')}</p>
        </div>
      </div>

      <div className="settings">
        <section className="card profile-card">
          <Avatar role={user.role} size={56} />
          <div>
            <strong>{user.fullName}</strong>
            <small className="muted block">
              {user.username}, {user.role === 'ADMIN' ? t('Admin') : t('Staff')}
            </small>
          </div>
        </section>

        <section className="card flush settings-list">
          <div className="settings-row">
            <span className="settings-icon">
              <Icon name="globe" size={18} />
            </span>
            <div className="settings-text">
              <strong>{t('Bahasa')}</strong>
              <small>{t('Bahasa yang dipakai di seluruh aplikasi')}</small>
            </div>
            <div className="segmented" role="radiogroup" aria-label={t('Bahasa')}>
              <button type="button" role="radio" aria-checked={lang === 'id'} className={lang === 'id' ? 'on' : ''} onClick={() => setLang('id')}>
                Indonesia
              </button>
              <button type="button" role="radio" aria-checked={lang === 'en'} className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>
                English
              </button>
            </div>
          </div>

          <button type="button" className="settings-row clickable" onClick={() => setShowPassword((s) => !s)} aria-expanded={showPassword}>
            <span className="settings-icon">
              <Icon name="lock" size={18} />
            </span>
            <div className="settings-text">
              <strong>{t('Ganti password')}</strong>
              <small>{t('Perbarui password untuk masuk ke aplikasi')}</small>
            </div>
            <span className={`chevron ${showPassword ? 'open' : ''}`}>
              <Icon name="chevron-right" size={18} />
            </span>
          </button>
          {showPassword && (
            <div className="settings-panel">
              <ChangePasswordForm onDone={() => setShowPassword(false)} />
            </div>
          )}

          {isAdmin && (
            <button type="button" className="settings-row clickable danger" onClick={() => setResetOpen(true)}>
              <span className="settings-icon">
                <Icon name="alert" size={18} />
              </span>
              <div className="settings-text">
                <strong>{t('Reset semua stok jadi 0')}</strong>
                <small>{t('Khusus admin. Stok gudang dan display semua barang dijadikan 0, riwayat tetap tersimpan.')}</small>
              </div>
            </button>
          )}

          <button type="button" className="settings-row clickable danger" onClick={() => setConfirmLogout(true)}>
            <span className="settings-icon">
              <Icon name="logout" size={18} />
            </span>
            <div className="settings-text">
              <strong>{t('Keluar')}</strong>
              <small>{t('Keluar dari akun di perangkat ini')}</small>
            </div>
          </button>
        </section>
      </div>

      {resetOpen && <ResetStockDialog onClose={() => setResetOpen(false)} />}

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
    </>
  );
}

function ChangePasswordForm({ onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({ oldPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // validasi langsung saat mengetik: kolom yang sudah disentuh dicek ulang
  const set = (k) => (e) => {
    const next = { ...form, [k]: e.target.value };
    setForm(next);
    setError('');
    const v = validate(next);
    setErrors((x) => {
      const out = { ...x, [k]: v[k] };
      if (k !== 'confirm' && next.confirm) out.confirm = v.confirm;
      if (k === 'oldPassword' && next.newPassword) out.newPassword = v.newPassword;
      return out;
    });
  };
  const cls = (k) => `field ${errors[k] ? 'invalid' : ''}`;

  function validate(f = form) {
    const v = {};
    if (!f.oldPassword) v.oldPassword = t('Password lama wajib diisi');
    if (!f.newPassword) v.newPassword = t('Password baru wajib diisi');
    else if (f.newPassword.length < 6) v.newPassword = t('Password baru minimal 6 karakter');
    else if (f.newPassword === f.oldPassword) v.newPassword = t('Password baru harus berbeda dari password lama');
    if (!f.confirm) v.confirm = t('Ulangi password baru');
    else if (f.confirm !== f.newPassword) v.confirm = t('Konfirmasi password tidak sama');
    return v;
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    const v = validate();
    setErrors(v);
    if (hasErrors(v)) return;
    setSaving(true);
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: { oldPassword: form.oldPassword, newPassword: form.newPassword },
      });
      toast.success(t('Password berhasil diganti'));
      setForm({ oldPassword: '', newPassword: '', confirm: '' });
      onDone();
    } catch (err) {
      if (err.raw === 'Password lama salah') setErrors({ oldPassword: err.message });
      else setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      {error && <div className="alert error">{error}</div>}
      <label className={cls('oldPassword')}>
        <span>{t('Password lama')}</span>
        <PasswordInput value={form.oldPassword} onChange={set('oldPassword')} invalid={Boolean(errors.oldPassword)} />
        <FieldError msg={errors.oldPassword} />
      </label>
      <label className={cls('newPassword')}>
        <span>{t('Password baru')}</span>
        <PasswordInput value={form.newPassword} onChange={set('newPassword')} autoComplete="new-password" invalid={Boolean(errors.newPassword)} />
        {errors.newPassword ? <FieldError msg={errors.newPassword} /> : <small className="hint">{t('Minimal 6 karakter')}</small>}
      </label>
      <label className={cls('confirm')}>
        <span>{t('Ulangi password baru')}</span>
        <PasswordInput value={form.confirm} onChange={set('confirm')} autoComplete="new-password" invalid={Boolean(errors.confirm)} />
        <FieldError msg={errors.confirm} />
      </label>
      <div className="form-actions">
        <SubmitButton loading={saving}>{t('Simpan password')}</SubmitButton>
      </div>
    </form>
  );
}

/** Admin: jadikan stok semua barang 0. Harus ketik RESET supaya tidak terpencet tidak sengaja. */
function ResetStockDialog({ onClose }) {
  const toast = useToast();
  const [confirm, setConfirm] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const ok = confirm.trim().toUpperCase() === 'RESET';

  async function submit(e) {
    e.preventDefault();
    if (!ok) return;
    setSaving(true);
    setError('');
    try {
      const res = await api('/api/movements/reset-all', { method: 'POST', body: { confirm: confirm.trim(), reason: reason.trim() || null } });
      toast.success(
        res.products === 0
          ? t('Semua stok memang sudah 0')
          : t('Stok {n} barang ({u} pcs) sudah dijadikan 0', { n: fmtNumber(res.products), u: fmtNumber(res.totalUnits) })
      );
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={t('Reset semua stok jadi 0?')} onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        {error && <div className="alert error">{error}</div>}
        <p className="confirm-msg">
          {t('Stok gudang dan display SEMUA barang akan dijadikan 0. Riwayat lama tidak dihapus, dan setiap barang dicatat sebagai stok opname atas nama kamu.')}
        </p>
        <label className="field">
          <span>
            {t('Alasan')} <span className="muted">{t('(opsional)')}</span>
          </span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder={t('mis. Mulai pencatatan baru awal bulan')} />
        </label>
        <label className="field">
          <span>{t('Ketik RESET untuk konfirmasi')}</span>
          <input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" autoCapitalize="characters" placeholder="RESET" />
        </label>
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('Batal')}
          </button>
          <button type="submit" className="btn danger" disabled={!ok || saving}>
            {saving ? t('Menyimpan…') : t('Ya, jadikan 0 semua')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
