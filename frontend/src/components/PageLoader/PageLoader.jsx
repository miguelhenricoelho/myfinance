import styles from './PageLoader.module.css';

export default function PageLoader() {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <span className={styles.mark} aria-hidden="true">
        <span>m</span>
      </span>
      <span className="sr-only">Carregando</span>
    </div>
  );
}
