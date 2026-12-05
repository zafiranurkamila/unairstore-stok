import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { FieldError, SubmitButton, clearError, hasErrors } from '../components/FormBits.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

export default function AccountPage() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ oldPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    clearError(setErrors, k);
  };
  const cls = (k) => `field ${errors[k] ? 'invalid' : ''}`;

  function validate() {
    const v = {};
    if (!form.oldPassword) v.oldPassword = 'Password lama wajib diisi';
    if (!form.newPassword) v.newPassword = 'Password baru wajib diisi';
    else if (form.newPassword.length < 6) v.newPassword = 'Password baru minimal 6 karakter';
    else if (form.newPassword === form.oldPassword) v.newPassword = 'Password baru harus berbeda dari password lama';
    if (!form.confirm) v.confirm = 'Ulangi password baru';
    else if (form.confirm !== form.newPassword) v.confirm = 'Konfirmasi password tidak sama';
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
      toast.success('Password berhasil diganti');
      setForm({ oldPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      if (err.message === 'Password lama salah') setErrors({ oldPassword: err.message });
      else setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Akun saya</h1>
          <p className="muted">
            {user.fullName} · <span className="mono">{user.username}</span> · {user.role === 'ADMIN' ? 'Admin' : 'Staff'}
          </p>
        </div>
        <button className="btn ghost" onClick={() => setConfirmLogout(true)}>
          Keluar
        </button>
      </div>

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

      <form className="card form narrow" onSubmit={submit} noValidate>
        <h2>Ganti password</h2>
        {error && <div className="alert error">{error}</div>}
        <label className={cls('oldPassword')}>
          <span>Password lama</span>
          <input type="password" value={form.oldPassword} onChange={set('oldPassword')} autoComplete="current-password" />
          <FieldError msg={errors.oldPassword} />
        </label>
        <label className={cls('newPassword')}>
          <span>Password baru</span>
          <input type="password" value={form.newPassword} onChange={set('newPassword')} autoComplete="new-password" />
          {errors.newPassword ? <FieldError msg={errors.newPassword} /> : <small className="hint">Minimal 6 karakter</small>}
        </label>
        <label className={cls('confirm')}>
          <span>Ulangi password baru</span>
          <input type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
          <FieldError msg={errors.confirm} />
        </label>
        <SubmitButton loading={saving}>Simpan password</SubmitButton>
      </form>
    </>
  );
}
