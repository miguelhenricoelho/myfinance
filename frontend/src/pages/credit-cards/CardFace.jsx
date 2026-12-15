import { Wifi } from 'lucide-react';
import { useAuth } from '../../contexts/auth/useAuth';
import { formatMoney } from '../../utils/format/format';
import { cardColor, cardInk } from './cardColors';
import styles from './CreditCards.module.css';

/** Nome como sai gravado num cartão: maiúsculas, sem acento, primeiro e último nome. */
const embossedName = (name = '') => {
  const parts = name.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(' ').toUpperCase();
  return `${parts[0]} ${parts[parts.length - 1]}`.toUpperCase();
};

/** O cartão desenhado, na cor do banco. */
export default function CardFace({ card, size = 'md', onClick }) {
  const { user } = useAuth();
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
      <span className={styles.faceRings} aria-hidden="true" />
      <span className={styles.faceShine} aria-hidden="true" />

      <span className={styles.faceTop}>
        <span className={styles.faceBank}>
          {card.institution || 'Cartão'}
          <small>crédito</small>
        </span>
        <span className={styles.faceSeal} aria-hidden="true">
          m
        </span>
      </span>

      <span className={styles.faceChipRow} aria-hidden="true">
        <span className={styles.chip} />
        <Wifi size={17} strokeWidth={1.8} className={styles.contactless} />
      </span>

      <span className={styles.faceName}>{card.name}</span>
      {user?.name && <span className={styles.faceHolder}>{embossedName(user.name)}</span>}

      <span className={styles.faceBottom}>
        <span>
          <small>Disponível</small>
          <b className="num">{formatMoney(card.availableLimit)}</b>
        </span>
        <span className={styles.faceDays}>
          <small>Fecha</small>
          <b className="num">{String(card.closingDay).padStart(2, '0')}</b>
          <i aria-hidden="true" />
          <small>Vence</small>
          <b className="num">{String(card.dueDay).padStart(2, '0')}</b>
        </span>
      </span>

      <span className={styles.faceBar} aria-hidden="true">
        <i style={{ width: `${used}%` }} />
      </span>
    </Tag>
  );
}
