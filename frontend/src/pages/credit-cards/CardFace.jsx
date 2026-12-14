import { Wifi } from 'lucide-react';
import { formatMoney } from '../../utils/format/format';
import { cardColor, cardInk } from './cardColors';
import styles from './CreditCards.module.css';

/** O cartão desenhado, na cor do banco. */
export default function CardFace({ card, size = 'md', onClick }) {
  const color = cardColor(card);
  const ink = cardInk(card);
  const used = card.creditLimit ? Math.min(100, (card.usedLimit / card.creditLimit) * 100) : 0;
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`${styles.face} ${styles[size]} ${card.status === 'inactive' ? styles.faceOff : ''}`}
      style={{ '--card': color, '--ink': ink }}
      onClick={onClick}
    >
      <span className={styles.faceTop}>
        <span className={styles.faceBank}>{card.institution || 'Cartão de crédito'}</span>
        <Wifi size={18} strokeWidth={1.8} className={styles.contactless} aria-hidden="true" />
      </span>
      <span className={styles.chip} aria-hidden="true" />
      <span className={styles.faceName}>{card.name}</span>
      <span className={styles.faceBottom}>
        <span>
          <small>Disponível</small>
          <b className="num">{formatMoney(card.availableLimit)}</b>
        </span>
        <span className={styles.faceDays}>
          fecha dia {card.closingDay}
          <br />
          vence dia {card.dueDay}
        </span>
      </span>
      <span className={styles.faceBar} aria-hidden="true">
        <i style={{ width: `${used}%` }} />
      </span>
    </Tag>
  );
}
