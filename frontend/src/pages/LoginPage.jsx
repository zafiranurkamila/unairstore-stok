import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import Icon from '../components/Icon.jsx';
import { FieldError, SubmitButton, clearError, hasErrors } from '../components/FormBits.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function validate() {
    const e = {};
    if (!username.trim()) e.username = 'Username wajib diisi';
    else if (/\s/.test(username.trim())) e.username = 'Username tidak boleh mengandung spasi';
    else if (username.trim().length < 3) e.username = 'Username minimal 3 karakter';
    if (!password) e.password = 'Password wajib diisi';
    else if (password.length < 6) e.password = 'Password minimal 6 karakter';
    return e;
  }

  async function submit(ev) {
    ev.preventDefault();
    setError('');
    const e = validate();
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
              setUsername(e.target.value);
              clearError(setErrors, 'username');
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
          <div className="password-wrap">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError(setErrors, 'password');
              }}
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
            >
              {showPassword ? 'Sembunyi' : 'Lihat'}
            </button>
          </div>
          <FieldError msg={errors.password} />
        </label>

        <SubmitButton loading={loading} loadingText="Memeriksa akun…" className="btn primary block">
          Masuk
        </SubmitButton>
      </form>
    </div>
  );
}
