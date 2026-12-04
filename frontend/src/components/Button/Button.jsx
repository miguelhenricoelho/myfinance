import { Link } from 'react-router-dom';
import styles from './Button.module.css';

/**
 * Botão do design system. Vira <Link> quando recebe "to".
 * variant: primary | secondary | ghost | paper
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  loading = false,
  block = false,
  icon: Icon,
  iconRight: IconRight,
  className = '',
  disabled,
  ...props
}) {
  const classes = [styles.btn, styles[variant], styles[size], block && styles.block, loading && styles.loading, className]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      {loading && <span className={styles.spinner} aria-hidden="true" />}
      <span className={styles.label}>
        {Icon && <Icon size={17} strokeWidth={1.8} aria-hidden="true" />}
        {children}
        {IconRight && <IconRight size={17} strokeWidth={1.8} aria-hidden="true" className={styles.arrow} />}
      </span>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    );
  }

  return (
    <button className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {content}
    </button>
  );
}
