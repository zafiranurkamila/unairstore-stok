import Icon from './Icon.jsx';

/** Foto profil bulat berisi ikon orang. Admin berwarna kuning, staff kuning muda. */
export default function Avatar({ role, size = 36 }) {
  return (
    <span className={`avatar ${role === 'ADMIN' ? 'admin' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon name="user" size={Math.round(size * 0.5)} />
    </span>
  );
}
