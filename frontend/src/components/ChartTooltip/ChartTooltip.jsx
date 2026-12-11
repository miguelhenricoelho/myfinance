import { formatMoney } from '../../utils/format/format';
import styles from './ChartTooltip.module.css';

/** Balão dos gráficos no estilo do design system. */
export default function ChartTooltip({ active, payload, label, labelFormatter = (l) => l, names = {} }) {
  if (!active || !payload?.length) return null;

  return (
    <div className={styles.tip}>
      <p className={styles.label}>{labelFormatter(label)}</p>
      <ul>
        {payload.map((item) => (
          <li key={item.dataKey}>
            <i style={{ background: item.color || item.stroke || item.fill }} />
            <span>{names[item.dataKey] || item.name}</span>
            <b className="num">{formatMoney(item.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
