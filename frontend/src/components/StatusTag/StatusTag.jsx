import styles from './StatusTag.module.css';

const LABELS = {
  pending: 'Pendente',
  overdue: 'Vencida',
  paid: 'Paga',
  received: 'Recebida',
  canceled: 'Cancelada',
  active: 'Ativa',
  inactive: 'Inativa',
  default: 'Padrão',
};

export default function StatusTag({ status, label }) {
  return <span className={`${styles.tag} ${styles[status] || ''}`}>{label || LABELS[status] || status}</span>;
}
