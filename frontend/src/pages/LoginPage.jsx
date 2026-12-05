import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import Icon from '../components/Icon.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    // server gratis bisa butuh waktu untuk "bangun"; beri tahu pengguna
    const timer = setTimeout(() => setSlow(true), 4000);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err.message);
    } finally {
      clearTimeout(timer);
      setSlow(false);
      setLoading(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <span className="brand-mark big" aria-hidden="true">
            <Icon name="box" size={28} />
          </span>
          <h1>Stok Unair Store</h1>
          <p>Masuk untuk mencatat dan memantau stok barang.</p>
        </div>

        {error && <div className="alert error">{error}</div>}

        <label className="field">
          <span>Username</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>

        <button className="btn primary block" disabled={loading}>
          {loading ? 'Memproses…' : 'Masuk'}
        </button>
        {slow && <p className="muted small center">Server sedang dibangunkan, tunggu sebentar (maks. ±1 menit)…</p>}
      </form>
    </div>
  );
}
