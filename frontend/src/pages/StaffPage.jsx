import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { fmtDateTime } from '../format.js';
import Select from '../components/Select.jsx';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { FieldError, PasswordInput, SubmitButton, hasErrors } from '../components/FormBits.jsx';
import { useToast } from '../toast.jsx';
import SuccessDialog from '../components/SuccessDialog.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Avatar from '../components/Avatar.jsx';
import { t } from '../i18n.js';
import { useStore } from '../store.jsx';

/** Admin tanpa toko = admin pusat (semua toko), admin dengan toko = admin toko. */
function roleName(u) {
  if (u.role !== 'ADMIN') return t('Staff');
  return u.storeId ? t('Admin toko') : t('Admin pusat');
}

export default function StaffPage() {
  const { user: me, isCentralAdmin } = useAuth();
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
      toast.success(t('Akun {name} dihapus', { name: u.fullName }));
      load();
    } catch (e) {
      // akun yang sudah mencatat stok tidak bisa dihapus: tawarkan nonaktifkan
      if (u.active && e.status === 409) setBlocked({ user: u, message: e.message });
      else toast.error(e.message);
    }
  }

  async function deactivate(u) {
    try {
      await api(`/api/users/${u.id}`, {
        method: 'PUT',
        body: { fullName: u.fullName, role: u.role, active: false, newPassword: null, storeId: u.storeId },
      });
      toast.success(t('Akun {name} dinonaktifkan', { name: u.fullName }));
      load();
    } catch (e) {
      toast.error(e.message);
    }
  }

  // kelompokkan akun per toko tempat bertugas, akun tanpa toko (admin) di paling atas
  const { stores } = useStore();
  const groups = [
    { key: 'all', name: t('Semua toko'), users: users.filter((u) => !u.storeId) },
    ...stores.map((st) => ({ key: st.id, name: st.name, users: users.filter((u) => u.storeId === st.id) })),
  ].filter((g) =>
    // admin toko hanya melihat kelompok tokonya sendiri
    isCentralAdmin ? g.key !== 'all' || g.users.length > 0 : g.key === me.storeId
  );

  const load = useCallback(() => {
    api('/api/users').then(setUsers).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('Akun staff')}</h1>
          <p className="muted">{t('Setiap staff punya akun sendiri supaya catatan stok jelas siapa yang input.')}</p>
        </div>
        <button className="btn primary" onClick={() => setEditing('new')}>
          <Icon name="plus" size={18} /> {t('Tambah staff')}
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}

      {groups.map((g) => (
        <section key={g.key} className="card flush staff-group">
          <div className="staff-group-head">
            <span className="settings-icon">
              <Icon name={g.key === 'all' ? 'grid' : 'store'} size={18} />
            </span>
            <div>
              <strong>{g.name}</strong>
              <small className="muted block">
                {g.key === 'all' ? t('Bisa memilih toko mana saja, {n} akun', { n: g.users.length }) : t('{n} akun bertugas di sini', { n: g.users.length })}
              </small>
            </div>
          </div>
          {g.users.length === 0 ? (
            <p className="muted small staff-group-empty">{t('Belum ada staff di toko ini.')}</p>
          ) : (
            <>
              <ul className="m-list">
                {g.users.map((u) => (
                  <li key={u.id} className={u.active ? '' : 'inactive'}>
                    <Avatar role={u.role} />
                    <div className="m-main">
                      <div className="m-top">
                        <strong>
                          {u.fullName}
                          {u.id === me.id && <small className="muted"> ({t('kamu')})</small>}
                        </strong>
                        <button className="btn small" onClick={() => setEditing(u)}>
                          {t('Edit')}
                        </button>
                      </div>
                      <small className="muted block">
                        {u.username}, {roleName(u)}
                      </small>
                      <div>{u.active ? <span className="pill ok">{t('Aktif')}</span> : <span className="pill">{t('Nonaktif')}</span>}</div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="table-wrap desktop-only">
                <table>
                  <thead>
                    <tr>
                      <th>{t('Nama')}</th>
                      <th>Username</th>
                      <th>{t('Peran')}</th>
                      <th>{t('Status')}</th>
                      <th>{t('Dibuat')}</th>
                      <th aria-label={t('Aksi')} />
                    </tr>
                  </thead>
                  <tbody>
                    {g.users.map((u) => (
                      <tr key={u.id} className={u.active ? '' : 'inactive'}>
                        <td>
                          <strong>{u.fullName}</strong>
                          {u.id === me.id && <small className="muted"> ({t('kamu')})</small>}
                        </td>
                        <td className="mono">{u.username}</td>
                        <td>{roleName(u)}</td>
                        <td>{u.active ? <span className="pill ok">{t('Aktif')}</span> : <span className="pill">{t('Nonaktif')}</span>}</td>
                        <td className="nowrap">{fmtDateTime(u.createdAt)}</td>
                        <td className="actions">
                          <button className="btn small ghost" onClick={() => setEditing(u)}>
                            {t('Edit')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      ))}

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
          title={t('Hapus akun staff?')}
          message={t('Akun {name} ({username}) akan dihapus permanen dan tidak bisa login lagi. Tindakan ini tidak bisa dibatalkan.', { name: deleting.fullName, username: deleting.username })}
          confirmText={t('Ya, hapus')}
          danger
          onConfirm={() => deleteUser(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}

      {blocked && (
        <ConfirmDialog
          title={t('Akun tidak bisa dihapus')}
          message={`${blocked.message} ${t('Akun nonaktif tidak bisa login, tapi namanya tetap tercatat di riwayat.')}`}
          confirmText={t('Nonaktifkan akun')}
          onConfirm={() => deactivate(blocked.user)}
          onClose={() => setBlocked(null)}
        />
      )}

      {created && (
        <SuccessDialog title={t('Akun staff berhasil dibuat')} onClose={() => setCreated(null)}>
          <p>
            {t('Akun untuk')} <strong>{created.fullName}</strong> {t('sudah bisa dipakai.')}
          </p>
          <dl className="success-detail">
            <dt>{t('Username')}</dt>
            <dd>{created.username}</dd>
            <dt>{t('Peran')}</dt>
            <dd>{roleName(created)}</dd>
          </dl>
          <p className="muted small">{t('Berikan username dan password awal ke staff, lalu minta mereka mengganti password di menu Pengaturan.')}</p>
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
    storeId: user?.storeId ? String(user.storeId) : '',
    password: '',
  });
  const toast = useToast();
  const { stores } = useStore();
  const { user: me, isCentralAdmin } = useAuth();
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
    if (!f.fullName.trim()) v.fullName = t('Nama lengkap wajib diisi');
    if (!user) {
      if (!f.username.trim()) v.username = t('Username wajib diisi');
      else if (/\s/.test(f.username.trim())) v.username = t('Username tidak boleh mengandung spasi');
      else if (!/^[a-zA-Z0-9._]{3,50}$/.test(f.username.trim()))
        v.username = t('Username 3–50 karakter, hanya huruf, angka, titik, atau underscore');
      if (!f.password) v.password = t('Password awal wajib diisi');
    }
    if (f.password && f.password.length < 6) v.password = t('Password minimal 6 karakter');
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
          body: { fullName: form.fullName, role: form.role, active: form.active, newPassword: form.password || null, storeId: form.storeId ? Number(form.storeId) : null },
        });
      } else {
        await api('/api/users', {
          method: 'POST',
          body: { username: form.username.trim(), fullName: form.fullName, role: form.role, password: form.password, storeId: form.storeId ? Number(form.storeId) : null },
        });
      }
      if (user) {
        toast.success(t('Akun {name} diperbarui', { name: form.fullName.trim() }));
        onSaved();
      } else {
        onSaved({ fullName: form.fullName.trim(), username: form.username.trim(), role: form.role, storeId: isCentralAdmin ? form.storeId : me.storeId });
      }
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={user ? t('Edit akun') : t('Tambah staff')} onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        {error && <div className="alert error">{error}</div>}
        <label className={cls('fullName')}>
          <span>{t('Nama lengkap')}</span>
          <input value={form.fullName} onChange={set('fullName')} maxLength={100} placeholder={t('mis. Siti Rahma')} />
          <FieldError msg={errors.fullName} />
        </label>
        <label className={cls('username')}>
          <span>{t('Username')}</span>
          <input
            value={form.username}
            onChange={set('username')}
            disabled={Boolean(user)}
            autoComplete="off"
            autoCapitalize="none"
            placeholder={t('mis. siti.rahma')}
          />
          {user ? <small className="hint">{t('Username tidak bisa diubah')}</small> : <FieldError msg={errors.username} />}
        </label>
        <div className="form-row">
          <label className="field">
            <span>{t('Peran')}</span>
            <Select value={form.role} onChange={set('role')} disabled={isSelf}>
              <option value="STAFF">{t('Staff')}</option>
              <option value="ADMIN">{form.storeId || !isCentralAdmin ? t('Admin toko') : t('Admin pusat')}</option>
            </Select>
          </label>
          {user && (
            <label className="check field-check">
              <input type="checkbox" checked={form.active} onChange={set('active')} disabled={isSelf} /> {t('Akun aktif')}
            </label>
          )}
        </div>
        <label className={cls('storeId')}>
          <span>{t('Toko')}</span>
          <Select value={isCentralAdmin ? form.storeId : String(me.storeId)} onChange={set('storeId')} disabled={isSelf || !isCentralAdmin}>
            <option value="">{t('Semua toko')}</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <small className="hint">
            {isSelf
              ? t('Toko akunmu sendiri tidak bisa diubah di sini.')
              : !isCentralAdmin
                ? t('Akun baru otomatis ditempatkan di tokomu.')
                : form.role === 'ADMIN'
                  ? form.storeId
                    ? t('Admin toko: mengelola stok, staff, dan koreksi di toko ini saja.')
                    : t('Admin pusat: mengelola semua toko.')
                  : form.storeId
                    ? t('Hanya bisa mencatat dan melihat stok toko ini.')
                    : t('Bisa memilih toko mana saja saat mencatat dan melihat stok.')}
          </small>
        </label>
        <label className={cls('password')}>
          <span>{user ? t('Password baru (kosongkan kalau tidak diganti)') : t('Password awal')}</span>
          <PasswordInput
            value={form.password}
            onChange={set('password')}
            autoComplete="new-password"
            invalid={Boolean(errors.password)}
          />
          {errors.password ? <FieldError msg={errors.password} /> : <small className="hint">{t('Minimal 6 karakter')}</small>}
        </label>
        <p className="muted small">{t('Staff bisa mencatat stok dan melihat laporan. Admin juga bisa mengelola barang, staff, dan stok opname.')}</p>
        <div className="form-actions">
          {user && !isSelf && (
            <button type="button" className="btn ghost danger-text" style={{ marginRight: 'auto' }} onClick={() => onDelete(user)}>
              {t('Hapus akun')}
            </button>
          )}
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('Batal')}
          </button>
          <SubmitButton loading={saving}>{t('Simpan')}</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}
