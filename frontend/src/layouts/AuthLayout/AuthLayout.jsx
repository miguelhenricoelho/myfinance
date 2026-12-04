import Logo from '../../components/Logo/Logo';
import styles from './AuthLayout.module.css';

export default function AuthLayout({ eyebrow, title, subtitle, children, footer, aside }) {
  return (
    <div className={styles.page}>
      <section className={styles.formSide}>
        <header className={styles.header}>
          <Logo />
        </header>

        <div className={styles.formWrap}>
          <div className={styles.intro}>
            {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
            <h1 className={styles.title}>{title}</h1>
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          {children}
          {footer && <div className={styles.footer}>{footer}</div>}
        </div>

        <p className={styles.legal}>Seus dados financeiros são só seus. Nem a equipe do MyFinance tem acesso aos seus lançamentos.</p>
      </section>

      <aside className={styles.artSide} aria-hidden="true">
        <div className={styles.lines} />
        {aside}
      </aside>
    </div>
  );
}
