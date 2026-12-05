import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { fmtDateTime } from '../format.js';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';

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
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (user) {
        await api(`/api/users/${user.id}`, {
          method: 'PUT',
          body: { fullName: form.fullName, role: form.role, active: form.active, newPassword: form.password || null },
        });
      } else {
        await api('/api/users', {
          method: 'POST',
          body: { username: form.username, fullName: form.fullName, role: form.role, password: form.password },
        });
      }
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={user ? 'Edit akun' : 'Tambah staff'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {error && <div className="alert error">{error}</div>}
        <label className="field">
          <span>Nama lengkap</span>
          <input value={form.fullName} onChange={set('fullName')} required maxLength={100} />
        </label>
        <label className="field">
          <span>Username</span>
          <input
            value={form.username}
            onChange={set('username')}
            disabled={Boolean(user)}
            required
            pattern="[a-zA-Z0-9._]{3,50}"
            title="3-50 karakter: huruf, angka, titik, atau underscore"
            autoComplete="off"
          />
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
        <label className="field">
          <span>{user ? 'Password baru (kosongkan kalau tidak diganti)' : 'Password awal'}</span>
          <input
            type="password"
            value={form.password}
            onChange={set('password')}
            minLength={6}
            required={!user}
            autoComplete="new-password"
          />
        </label>
        <p className="muted small">Staff bisa mencatat stok dan melihat laporan. Admin juga bisa mengelola barang, staff, dan stok opname.</p>
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn primary" disabled={saving}>
            {saving ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
