import { useId, useState } from 'react';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import styles from './TextField.module.css';

/**
 * Campo do design system.
 * as="input" (padrão) | "select" | "textarea". "prefix" mostra um texto fixo antes do valor (ex.: R$).
 */
export default function TextField({
  label,
  error,
  hint,
  type = 'text',
  as = 'input',
  prefix,
  optional = false,
  className = '',
  children,
  ...props
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  const common = {
    id,
    'aria-invalid': Boolean(error),
    'aria-describedby': describedBy,
    ...props,
  };

  let control;
  if (as === 'select') {
    control = (
      <>
        <select className={`${styles.input} ${styles.select}`} {...common}>
          {children}
        </select>
        <ChevronDown className={styles.chevron} size={17} strokeWidth={1.8} aria-hidden="true" />
      </>
    );
  } else if (as === 'textarea') {
    control = <textarea className={`${styles.input} ${styles.textarea}`} rows={3} {...common} />;
  } else {
    control = (
      <>
        {prefix && (
          <span className={styles.prefix} aria-hidden="true">
            {prefix}
          </span>
        )}
        <input type={isPassword && visible ? 'text' : type} className={styles.input} {...common} />
        {isPassword && (
          <button
            type="button"
            className={styles.toggle}
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Esconder senha' : 'Mostrar senha'}
          >
            {visible ? <EyeOff size={18} strokeWidth={1.7} /> : <Eye size={18} strokeWidth={1.7} />}
          </button>
        )}
      </>
    );
  }

  return (
    <div className={`${styles.field} ${error ? styles.invalid : ''} ${className}`}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
          {optional && <span className={styles.optional}>opcional</span>}
        </label>
      )}

      <div className={`${styles.control} ${prefix ? styles.hasPrefix : ''}`}>{control}</div>

      {error ? (
        <p id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className={styles.hint}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}
