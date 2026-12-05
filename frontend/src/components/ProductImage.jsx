import { useState } from 'react';
import { imgSrc } from '../api.js';
import Icon from './Icon.jsx';

/** Foto barang dengan cadangan ikon kalau foto belum ada / gagal dimuat. */
export default function ProductImage({ url, alt = '', className = 'thumb' }) {
  const [failed, setFailed] = useState(false);
  const src = imgSrc(url);
  if (!src || failed) {
    return (
      <span className={`${className} thumb-empty`} role="img" aria-label={alt || 'Belum ada foto'}>
        <Icon name="image" size={className.includes('thumb') ? 18 : 32} />
      </span>
    );
  }
  return <img className={className} src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
}
