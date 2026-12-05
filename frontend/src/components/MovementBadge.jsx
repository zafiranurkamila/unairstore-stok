import { MOVEMENT_TYPES } from '../format.js';

export default function MovementBadge({ type }) {
  const t = MOVEMENT_TYPES[type] || { label: type, tone: 'adjust' };
  return <span className={`badge tone-${t.tone}`}>{t.label}</span>;
}
