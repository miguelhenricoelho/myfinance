import { ArrowLeft } from 'lucide-react';
import Button from '../../components/Button/Button';
import Logo from '../../components/Logo/Logo';
import styles from './NotFound.module.css';

export default function NotFound() {
  return (
    <div className={styles.page}>
      <Logo />
      <div className={styles.body}>
        <p className={`${styles.code} num`}>404</p>
        <h1 className={styles.title}>Essa página não está no caderno.</h1>
        <p className={styles.text}>O endereço pode ter mudado ou nunca ter existido.</p>
        <Button to="/" variant="secondary" icon={ArrowLeft}>
          Voltar ao início
        </Button>
      </div>
    </div>
  );
}
