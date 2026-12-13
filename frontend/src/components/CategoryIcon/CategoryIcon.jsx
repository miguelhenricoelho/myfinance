import { Tag } from 'lucide-react';
import { CATEGORY_ICONS } from './categoryIcons';
import styles from './CategoryIcon.module.css';

export default function CategoryIcon({ icon, color = '#5E5A52', size = 'md' }) {
  const Icon = CATEGORY_ICONS[icon] || Tag;

  return (
    <span className={`${styles.icon} ${styles[size]}`} style={{ '--cor': color }} aria-hidden="true">
      <Icon strokeWidth={1.8} />
    </span>
  );
}
