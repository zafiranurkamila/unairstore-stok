import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { fmtDateTime } from '../format.js';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { FieldError, PasswordInput, SubmitButton, hasErrors } from '../components/FormBits.jsx';
import { useToast } from '../toast.jsx';
import SuccessDialog from '../components/SuccessDialog.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Avatar from '../components/Avatar.jsx';

export default function StaffPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | user
  const [created, setCreated] = useState(null); // akun yang baru dibuat
  const [deleting, setDeleting] = useState(null); // akun yang mau dihapus
  const [blocked, setBlocked] = useState(null); // { user, message } kalau tidak bisa dihapus
  const toast = useToast();

  async function deleteUser(u) {
    try {
      await api(`/api/users/${u.id}`, { method: 'DELETE' });
      toast.success(`Akun ${u.fullName} dihapus`);
      load();
    } catch (e) {
      // akun yang sudah mencatat stok tidak bisa dihapus: tawarkan nonaktifkan
      if (u.active && e.message.includes('Nonaktifkan')) setBlocked({ user: u, message: e.message });
      else toast.error(e.message);
    }
  }

  async function deactivate(u) {
    try {
      await api(`/api/users/${u.id}`, {
        method: 'PUT',
        body: { fullName: u.fullName, role: u.role, active: false, newPassword: null },
      });
      toast.success(`Akun ${u.fullName} dinonaktifkan`);
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }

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
        <ul className="m-list">
          {users.map((u) => (
            <li key={u.id} className={u.active ? '' : 'inactive'}>
              <Avatar role={u.role} />
              <div className="m-main">
                <div className="m-top">
                  <strong>
                    {u.fullName}
                    {u.id === me.id && <small className="muted"> (kamu)</small>}
                  </strong>
                  <button className="btn small" onClick={() => setEditing(u)}>
                    Edit
                  </button>
                </div>
                <small className="muted block">
                  {u.username}, {u.role === 'ADMIN' ? 'Admin' : 'Staff'}
                </small>
                <div>{u.active ? <span className="pill ok">Aktif</span> : <span className="pill">Nonaktif</span>}</div>
              </div>
            </li>
          ))}
        </ul>
        <div className="table-wrap desktop-only">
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
          onDelete={(u) => {
            setEditing(null);
            setDeleting(u);
          }}
          onSaved={(info) => {
            setEditing(null);
            if (info) setCreated(info);
            load();
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Hapus akun staff?"
          message={`Akun ${deleting.fullName} (${deleting.username}) akan dihapus permanen dan tidak bisa login lagi. Tindakan ini tidak bisa dibatalkan.`}
          confirmText="Ya, hapus"
          danger
          onConfirm={() => deleteUser(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}

      {blocked && (
        <ConfirmDialog
          title="Akun tidak bisa dihapus"
          message={`${blocked.message} Akun nonaktif tidak bisa login, tapi namanya tetap tercatat di riwayat.`}
          confirmText="Nonaktifkan akun"
          onConfirm={() => deactivate(blocked.user)}
          onClose={() => setBlocked(null)}
        />
      )}

      {created && (
        <SuccessDialog title="Akun staff berhasil dibuat" onClose={() => setCreated(null)}>
          <p>
            Akun untuk <strong>{created.fullName}</strong> sudah bisa dipakai.
          </p>
          <dl className="success-detail">
            <dt>Username</dt>
            <dd>{created.username}</dd>
            <dt>Peran</dt>
            <dd>{created.role === 'ADMIN' ? 'Admin' : 'Staff'}</dd>
          </dl>
          <p className="muted small">Berikan username dan password awal ke staff, lalu minta mereka mengganti password di menu Akun.</p>
        </SuccessDialog>
      )}
    </>
  );
}

function UserForm({ user, isSelf, onClose, onSaved, onDelete }) {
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
    if (f.password && f.password.length < 6) v.password = 'Password minimal 6 karakter';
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
      if (user) {
        toast.success(`Akun ${form.fullName.trim()} diperbarui`);
        onSaved();
      } else {
        onSaved({ fullName: form.fullName.trim(), username: form.username.trim(), role: form.role });
      }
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
          {user && !isSelf && (
            <button type="button" className="btn ghost danger-text" style={{ marginRight: 'auto' }} onClick={() => onDelete(user)}>
              Hapus akun
            </button>
          )}
          <button type="button" className="btn ghost" onClick={onClose}>
            Batal
          </button>
          <SubmitButton loading={saving}>Simpan</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}
