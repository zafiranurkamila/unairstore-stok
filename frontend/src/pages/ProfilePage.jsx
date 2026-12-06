import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { FieldError, SubmitButton } from '../components/FormBits.jsx';
import Avatar from '../components/Avatar.jsx';
import Icon from '../components/Icon.jsx';
import { fmtDateTime } from '../format.js';
import { t } from '../i18n.js';
import { ChangePasswordForm } from './AccountPage.jsx';

/** Halaman Profil: data akun sendiri, ubah nama, dan ganti password. */
export default function ProfilePage() {
  const { user } = useAuth();
  const roleLabel = user.role === 'ADMIN' ? (user.storeId ? t('Admin toko') : t('Admin pusat')) : t('Staff');

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('Profil saya')}</h1>
          <p className="muted">{t('Kelola data akunmu sendiri.')}</p>
        </div>
      </div>

      <div className="settings profile-page">
        <section className="card profile-hero">
          <Avatar role={user.role} size={72} />
          <div className="profile-hero-text">
            <strong>{user.fullName}</strong>
            <span className="muted">@{user.username}</span>
            <div className="profile-tags">
              <span className="pill ok">{roleLabel}</span>
              <span className="profile-store">
                <Icon name="store" size={14} />
                {user.storeName || t('Semua toko')}
              </span>
            </div>
          </div>
        </section>

        <section className="card">
          <h2 className="profile-title">{t('Data akun')}</h2>
          <ProfileForm />
          <dl className="profile-facts">
            <dt>{t('Username')}</dt>
            <dd className="mono">{user.username}</dd>
            <dt>{t('Peran')}</dt>
            <dd>{roleLabel}</dd>
            <dt>{t('Toko')}</dt>
            <dd>{user.storeName || t('Semua toko')}</dd>
            {user.createdAt && (
              <>
                <dt>{t('Akun dibuat')}</dt>
                <dd>{fmtDateTime(user.createdAt)}</dd>
              </>
            )}
          </dl>
          <p className="muted small">{t('Username, peran, dan toko hanya bisa diubah oleh admin di menu Staff.')}</p>
        </section>

        <section className="card">
          <h2 className="profile-title">{t('Ganti password')}</h2>
          <ChangePasswordForm onDone={() => {}} />
        </section>
      </div>
    </>
  );
}

function ProfileForm() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.fullName);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const changed = name.trim() !== user.fullName;

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) {
      setError(t('Nama lengkap wajib diisi'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await api('/api/auth/me', { method: 'PUT', body: { fullName: name.trim() } });
      updateUser(res);
      setName(res.fullName);
      toast.success(t('Nama berhasil diperbarui'));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className={`field ${error ? 'invalid' : ''}`}>
        <span>{t('Nama lengkap')}</span>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(e.target.value.trim() ? '' : t('Nama lengkap wajib diisi'));
          }}
          maxLength={100}
        />
        <FieldError msg={error} />
      </label>
      {changed && (
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={() => { setName(user.fullName); setError(''); }}>
            {t('Batal')}
          </button>
          <SubmitButton loading={saving}>{t('Simpan nama')}</SubmitButton>
        </div>
      )}
    </form>
  );
}
