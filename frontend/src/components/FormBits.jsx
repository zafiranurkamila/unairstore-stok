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
export function SubmitButton({ loading, children, loadingText = 'Menyimpan…', className = 'btn primary', ...rest }) {
  return (
    <button type="submit" className={className} disabled={loading} aria-busy={loading} {...rest}>
      {loading && <Spinner />}
      {loading ? loadingText : children}
    </button>
  );
}

/** Hapus pesan error satu kolom saat isinya diubah. */
export function clearError(setErrors, key) {
  setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
}

export const hasErrors = (errors) => Object.values(errors).some(Boolean);
