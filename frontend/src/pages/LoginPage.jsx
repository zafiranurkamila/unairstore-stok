import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import Icon from '../components/Icon.jsx';
import { getLang, setLang, t } from '../i18n.js';
import { FieldError, PasswordInput, SubmitButton, hasErrors } from '../components/FormBits.jsx';

// Tiga kolom foto yang bergerak di halaman login
const LOGIN_COLUMNS = [
  { cls: '', skus: ['TMB-004', 'APP-002', 'ACC-011', 'TMB-010', 'APP-008', 'ACC-024'] },
  { cls: 'down', skus: ['CAP-002', 'ESN-002', 'APP-009', 'TMB-013', 'ACC-020', 'STA-007'] },
  { cls: 'slow', skus: ['APP-004', 'TMB-001', 'ESN-004', 'CAP-001', 'PRM-003', 'TMB-007'] },
];
const STRIP = LOGIN_COLUMNS.flatMap((c) => c.skus);

function checkUsername(v) {
  const s = v.trim();
  if (!s) return t('Username wajib diisi');
  if (/\s/.test(s)) return t('Username tidak boleh mengandung spasi');
  if (s.length < 3) return t('Username minimal 3 karakter');
  return undefined;
}

function checkPassword(v) {
  if (!v) return t('Password wajib diisi');
  if (v.length < 6) return t('Password minimal 6 karakter');
  return undefined;
}

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(ev) {
    ev.preventDefault();
    setError('');
    const e = { username: checkUsername(username), password: checkPassword(password) };
    setErrors(e);
    if (hasErrors(e)) return;

    setLoading(true);
    try {
      const user = await login(username.trim(), password);
      toast.success(t('Selamat datang, {name}!', { name: user.fullName.split(' ')[0] }));
    } catch (err) {
      if (err.raw === 'Username atau password salah') {
        setError(t('Username atau password salah. Periksa lagi huruf besar/kecil dan coba lagi.'));
        setPassword('');
      } else {
        setError(err.message);
      }
      toast.error(t('Gagal masuk'));
      setLoading(false);
    }
  }

  return (
    <div className="login-wrap">
      <aside className="login-side">
        <div>
          <h2>{t('Catat stok gudang dan display tanpa kertas')}</h2>
          <p>{t('Setiap barang masuk, pindah ke display, dan terjual tercatat rapi lengkap dengan siapa yang mencatat.')}</p>
        </div>
        <div className="login-photos" aria-hidden="true">
          {LOGIN_COLUMNS.map((col, i) => (
            <div key={i} className={`photo-col ${col.cls}`}>
              {/* daftar foto diulang dua kali supaya gerakannya menyambung tanpa putus */}
              {[...col.skus, ...col.skus].map((sku, j) => (
                <img key={j} src={`/products/${sku}.jpg`} alt="" />
              ))}
            </div>
          ))}
        </div>
        {/* versi HP: satu baris foto yang berjalan ke samping */}
        <div className="login-strip" aria-hidden="true">
          <div className="strip-track">
            {[...STRIP, ...STRIP].map((sku, j) => (
              <img key={j} src={`/products/${sku}.jpg`} alt="" />
            ))}
          </div>
        </div>
      </aside>

      <div className="login-main">
      <form className="login-card" onSubmit={submit} noValidate>
        <div className="segmented login-lang" role="radiogroup" aria-label={t('Bahasa')}>
          <button type="button" className={getLang() === 'id' ? 'on' : ''} onClick={() => setLang('id')}>ID</button>
          <button type="button" className={getLang() === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
        </div>
        <div className="login-brand">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <Icon name="box" size={22} />
            </span>
            <div>
              <strong>Unair Store</strong>
              <small>{t('Sistem stok barang')}</small>
            </div>
          </div>
          <h1>{t('Masuk ke akun')}</h1>
          <p>{t('Gunakan username dan password yang diberikan admin.')}</p>
        </div>

        {error && <div className="alert error">{error}</div>}

        <label className={`field ${errors.username ? 'invalid' : ''}`}>
          <span>Username</span>
          <input
            value={username}
            onChange={(e) => {
              const v = e.target.value;
              setUsername(v);
              setError('');
              // peringatan langsung muncul saat mengetik
              setErrors((x) => ({ ...x, username: checkUsername(v) }));
            }}
            autoComplete="username"
            autoCapitalize="none"
            placeholder={t('mis. admin')}
            autoFocus
            aria-invalid={Boolean(errors.username)}
          />
          <FieldError msg={errors.username} />
        </label>

        <label className={`field ${errors.password ? 'invalid' : ''}`}>
          <span>Password</span>
          <PasswordInput
            value={password}
            onChange={(e) => {
              const v = e.target.value;
              setPassword(v);
              setError('');
              setErrors((x) => ({ ...x, password: checkPassword(v) }));
            }}
            invalid={Boolean(errors.password)}
          />
          <FieldError msg={errors.password} />
        </label>

        <SubmitButton loading={loading} loadingText={t('Memeriksa akun…')} className="btn primary block">
          {t('Masuk')}
        </SubmitButton>
      </form>
      </div>
    </div>
  );
}
