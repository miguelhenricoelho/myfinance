import { splitCents, toCents } from '../../utils/format/format';
import styles from './Money.module.css';

/** Valor em serifa com os centavos menores, como no protótipo. */
export default function Money({ value, size = 'md', prefix = 'R$ ', tone, className = '' }) {
  const { int, cents } = splitCents(toCents(value));

  return (
    <span className={`${styles.money} ${styles[size]} ${tone ? styles[tone] : ''} ${className} num`}>
      {prefix}
      {int}
      <small>,{cents}</small>
    </span>
  );
}
