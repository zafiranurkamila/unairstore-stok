import { MOVEMENT_TYPES } from '../format.js';
import { t as tr } from '../i18n.js';

export default function MovementBadge({ type }) {
  const t = MOVEMENT_TYPES[type] || { label: type, tone: 'adjust' };
  return <span className={`badge tone-${t.tone}`}>{tr(t.label)}</span>;
}
