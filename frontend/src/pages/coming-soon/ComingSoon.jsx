import { ArrowLeft } from 'lucide-react';
import Button from '../../components/Button/Button';
import styles from './ComingSoon.module.css';

export default function ComingSoon({ item }) {
  const { icon: Icon, label, description, part } = item;

  return (
    <section className={styles.page}>
      <div className={styles.card}>
        <span className={styles.icon}>
          <Icon size={26} strokeWidth={1.5} />
        </span>
        <p className={styles.eyebrow}>{typeof part === 'number' ? `Chega na parte ${part}` : 'Em uma próxima versão'}</p>
        <h1 className={styles.title}>{label}</h1>
        <p className={styles.text}>{description}</p>
        <Button to="/app" variant="secondary" icon={ArrowLeft}>
          Voltar para a visão geral
        </Button>
      </div>
    </section>
  );
}
