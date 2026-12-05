import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function AccountPage() {
  const { user, logout } = useAuth();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (newPassword !== confirm) {
      setMsg({ type: 'error', text: 'Konfirmasi password baru tidak sama' });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      await api('/api/auth/change-password', { method: 'POST', body: { oldPassword, newPassword } });
      setMsg({ type: 'success', text: 'Password berhasil diganti' });
      setOldPassword('');
      setNewPassword('');
      setConfirm('');
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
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
        <button className="btn ghost" onClick={logout}>
          Keluar
        </button>
      </div>

      <form className="card form narrow" onSubmit={submit}>
        <h2>Ganti password</h2>
        {msg && <div className={`alert ${msg.type}`}>{msg.text}</div>}
        <label className="field">
          <span>Password lama</span>
          <input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        <label className="field">
          <span>Password baru</span>
          <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={6} required autoComplete="new-password" />
        </label>
        <label className="field">
          <span>Ulangi password baru</span>
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={6} required autoComplete="new-password" />
        </label>
        <button className="btn primary" disabled={saving}>
          {saving ? 'Menyimpan…' : 'Simpan password'}
        </button>
      </form>
    </>
  );
}
