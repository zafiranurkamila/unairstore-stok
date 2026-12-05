import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { fmtDateTime } from '../format.js';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { FieldError, PasswordInput, SubmitButton, hasErrors } from '../components/FormBits.jsx';
import { useToast } from '../toast.jsx';

export default function StaffPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | user

  const load = useCallback(() => {
    api('/api/users').then(setUsers).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Akun staff</h1>
          <p className="muted">Setiap staff punya akun sendiri supaya catatan stok jelas siapa yang input.</p>
        </div>
        <button className="btn primary" onClick={() => setEditing('new')}>
          <Icon name="plus" size={18} /> Tambah staff
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card flush">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Username</th>
                <th>Peran</th>
                <th>Status</th>
                <th>Dibuat</th>
                <th aria-label="Aksi" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={u.active ? '' : 'inactive'}>
                  <td>
                    <strong>{u.fullName}</strong>
                    {u.id === me.id && <small className="muted"> (kamu)</small>}
                  </td>
                  <td className="mono">{u.username}</td>
                  <td>{u.role === 'ADMIN' ? 'Admin' : 'Staff'}</td>
                  <td>{u.active ? <span className="pill ok">Aktif</span> : <span className="pill">Nonaktif</span>}</td>
                  <td className="nowrap">{fmtDateTime(u.createdAt)}</td>
                  <td className="actions">
                    <button className="btn small ghost" onClick={() => setEditing(u)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <UserForm
          user={editing === 'new' ? null : editing}
          isSelf={editing !== 'new' && editing.id === me.id}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </>
  );
}

function UserForm({ user, isSelf, onClose, onSaved }) {
  const [form, setForm] = useState({
    username: user?.username || '',
    fullName: user?.fullName || '',
    role: user?.role || 'STAFF',
    active: user ? user.active : true,
    password: '',
  });
  const toast = useToast();
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // validasi langsung saat mengetik
  const set = (k) => (e) => {
    const next = { ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value };
    setForm(next);
    setErrors((x) => ({ ...x, [k]: validate(next)[k] }));
  };
  const cls = (k) => `field ${errors[k] ? 'invalid' : ''}`;

  function validate(f = form) {
    const v = {};
    if (!f.fullName.trim()) v.fullName = 'Nama lengkap wajib diisi';
    if (!user) {
      if (!f.username.trim()) v.username = 'Username wajib diisi';
      else if (/\s/.test(f.username.trim())) v.username = 'Username tidak boleh mengandung spasi';
      else if (!/^[a-zA-Z0-9._]{3,50}$/.test(f.username.trim()))
        v.username = 'Username 3–50 karakter, hanya huruf, angka, titik, atau underscore';
      if (!f.password) v.password = 'Password awal wajib diisi';
    }
    if (f.password && f.password.length < 6) v.password = `Password minimal 6 karakter (baru ${f.password.length})`;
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
      if (user) {
        await api(`/api/users/${user.id}`, {
          method: 'PUT',
          body: { fullName: form.fullName, role: form.role, active: form.active, newPassword: form.password || null },
        });
      } else {
        await api('/api/users', {
          method: 'POST',
          body: { username: form.username.trim(), fullName: form.fullName, role: form.role, password: form.password },
        });
      }
      toast.success(user ? `Akun ${form.fullName.trim()} diperbarui` : `Akun ${form.fullName.trim()} berhasil dibuat`);
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={user ? 'Edit akun' : 'Tambah staff'} onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        {error && <div className="alert error">{error}</div>}
        <label className={cls('fullName')}>
          <span>Nama lengkap</span>
          <input value={form.fullName} onChange={set('fullName')} maxLength={100} placeholder="mis. Siti Rahma" />
          <FieldError msg={errors.fullName} />
        </label>
        <label className={cls('username')}>
          <span>Username</span>
          <input
            value={form.username}
            onChange={set('username')}
            disabled={Boolean(user)}
            autoComplete="off"
            autoCapitalize="none"
            placeholder="mis. siti.rahma"
          />
          {user ? <small className="hint">Username tidak bisa diubah</small> : <FieldError msg={errors.username} />}
        </label>
        <div className="form-row">
          <label className="field">
            <span>Peran</span>
            <select value={form.role} onChange={set('role')} disabled={isSelf}>
              <option value="STAFF">Staff</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          {user && (
            <label className="check field-check">
              <input type="checkbox" checked={form.active} onChange={set('active')} disabled={isSelf} /> Akun aktif
            </label>
          )}
        </div>
        <label className={cls('password')}>
          <span>{user ? 'Password baru (kosongkan kalau tidak diganti)' : 'Password awal'}</span>
          <PasswordInput
            value={form.password}
            onChange={set('password')}
            autoComplete="new-password"
            invalid={Boolean(errors.password)}
          />
          {errors.password ? <FieldError msg={errors.password} /> : <small className="hint">Minimal 6 karakter</small>}
        </label>
        <p className="muted small">Staff bisa mencatat stok dan melihat laporan. Admin juga bisa mengelola barang, staff, dan stok opname.</p>
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Batal
          </button>
          <SubmitButton loading={saving}>Simpan</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}
