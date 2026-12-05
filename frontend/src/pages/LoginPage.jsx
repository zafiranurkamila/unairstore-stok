import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import Icon from '../components/Icon.jsx';
import { FieldError, PasswordInput, SubmitButton, hasErrors } from '../components/FormBits.jsx';

function checkUsername(v) {
  const s = v.trim();
  if (!s) return 'Username wajib diisi';
  if (/\s/.test(s)) return 'Username tidak boleh mengandung spasi';
  if (s.length < 3) return 'Username minimal 3 karakter';
  return undefined;
}

function checkPassword(v) {
  if (!v) return 'Password wajib diisi';
  if (v.length < 6) return `Password minimal 6 karakter (baru ${v.length})`;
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
      toast.success(`Selamat datang, ${user.fullName.split(' ')[0]}!`);
    } catch (err) {
      if (err.message === 'Username atau password salah') {
        setError('Username atau password salah. Periksa lagi huruf besar/kecil dan coba lagi.');
        setPassword('');
      } else {
        setError(err.message);
      }
      toast.error('Gagal masuk');
      setLoading(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit} noValidate>
        <div className="login-brand">
          <span className="brand-mark big" aria-hidden="true">
            <Icon name="box" size={28} />
          </span>
          <h1>Stok Unair Store</h1>
          <p>Masuk untuk mencatat dan memantau stok barang.</p>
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
            placeholder="mis. admin"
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

        <SubmitButton loading={loading} loadingText="Memeriksa akun…" className="btn primary block">
          Masuk
        </SubmitButton>
      </form>
    </div>
  );
}
