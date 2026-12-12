import CategoryIcon from '../CategoryIcon/CategoryIcon';
import { formatMoney } from '../../utils/format/format';
import styles from './CategoryBars.module.css';

/** Gráfico 2: categorias que concentram os maiores gastos, em barras horizontais. */
export default function CategoryBars({ items, max = 6 }) {
  const top = items.slice(0, max);
  const rest = items.slice(max);
  const biggest = top[0]?.total || 1;

  const rows = rest.length
    ? [
        ...top,
        {
          name: `Outras ${rest.length}`,
          color: '#8E887C',
          icon: 'tag',
          total: Math.round(rest.reduce((a, c) => a + c.total, 0) * 100) / 100,
          share: Math.round(rest.reduce((a, c) => a + c.share, 0) * 10) / 10,
        },
      ]
    : top;

  return (
    <ul className={styles.list}>
      {rows.map((c, i) => (
        <li key={c.name} style={{ '--i': i }}>
          <CategoryIcon icon={c.icon} color={c.color} size="sm" />
          <div className={styles.body}>
            <div className={styles.line}>
              <span>{c.name}</span>
              <b className="num">{formatMoney(c.total).replace('R$ ', '')}</b>
            </div>
            <div className={styles.track}>
              <i style={{ width: `${Math.max((c.total / biggest) * 100, 2)}%`, background: c.color }} />
            </div>
          </div>
          <span className={`${styles.share} num`}>{c.share.toString().replace('.', ',')}%</span>
        </li>
      ))}
    </ul>
  );
}
