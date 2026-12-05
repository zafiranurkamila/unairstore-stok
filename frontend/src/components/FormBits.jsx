import { useState } from 'react';
import Icon from './Icon.jsx';
import { t } from '../i18n.js';

/** Kolom password dengan tombol ikon mata untuk menampilkan/menyembunyikan. */
export function PasswordInput({ value, onChange, autoComplete = 'current-password', invalid = false, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-wrap">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        aria-invalid={invalid}
        {...rest}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? t('Sembunyikan password') : t('Tampilkan password')}
        title={show ? t('Sembunyikan password') : t('Tampilkan password')}
      >
        <Icon name={show ? 'eye-off' : 'eye'} size={20} />
      </button>
    </div>
  );
}

/** Pesan error merah di bawah kolom form. */
export function FieldError({ msg }) {
  if (!msg) return null;
  return (
    <small className="field-error" role="alert">
      {msg}
    </small>
  );
}

/** Animasi loading kecil untuk tombol. */
export function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}

/** Tombol simpan dengan animasi loading. */
export function SubmitButton({ loading, children, loadingText, className = 'btn primary', ...rest }) {
  return (
    <button type="submit" className={className} disabled={loading} aria-busy={loading} {...rest}>
      {loading && <Spinner />}
      {loading ? loadingText || t('Menyimpan…') : children}
    </button>
  );
}

/** Hapus pesan error satu kolom saat isinya diubah. */
export function clearError(setErrors, key) {
  setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
}

export const hasErrors = (errors) => Object.values(errors).some(Boolean);
