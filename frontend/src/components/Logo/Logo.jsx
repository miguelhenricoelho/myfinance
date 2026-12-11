import { Link } from 'react-router-dom';
import styles from './Logo.module.css';

export default function Logo({ to = '/', tone = 'ink', size = 'md' }) {
  return (
    <Link to={to} className={`${styles.logo} ${styles[tone]} ${styles[size]}`} aria-label="MyFinance, início">
      <span className={styles.mark} aria-hidden="true">
        <span>m</span>
      </span>
      <span className={styles.word}>
        <i>my</i>finance
      </span>
    </Link>
  );
}
