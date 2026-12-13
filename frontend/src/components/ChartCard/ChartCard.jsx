import styles from './ChartCard.module.css';

/**
 * Moldura dos gráficos: título, legenda e um estado vazio honesto
 * quando não há dados no período.
 */
export default function ChartCard({ title, subtitle, legend = [], empty, emptyText = 'Sem dados no período.', action, className = '', children }) {
  return (
    <article className={`${styles.card} ${className}`}>
      <header className={styles.head}>
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {legend.length > 0 && (
          <ul className={styles.legend}>
            {legend.map((item) => (
              <li key={item.label}>
                <i className={item.dashed ? styles.dashed : ''} style={{ '--cor': item.color }} />
                {item.label}
              </li>
            ))}
          </ul>
        )}
        {action}
      </header>
      {empty ? <div className={styles.empty}>{emptyText}</div> : <div className={styles.body}>{children}</div>}
    </article>
  );
}
