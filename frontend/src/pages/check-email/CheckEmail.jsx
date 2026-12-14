import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout/AuthLayout';
import AuthShowcase from '../../components/AuthShowcase/AuthShowcase';
import Button from '../../components/Button/Button';
import { api } from '../../services/api/api';
import styles from './CheckEmail.module.css';

const COOLDOWN = 45;

/** Depois do cadastro: a conta só é ativada pelo link enviado por e-mail. */
export default function CheckEmail() {
  const { state } = useLocation();
  const email = state?.email;
  const [wait, setWait] = useState(state?.resent ? COOLDOWN : 0);
  const [sent, setSent] = useState(Boolean(state?.resent));

  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (!email) return <Navigate to="/criar-conta" replace />;

  const resend = async () => {
    setWait(COOLDOWN);
    await api.post('/auth/resend-verification', { email }).catch(() => {});
    setSent(true);
  };

  return (
    <AuthLayout
      eyebrow="Quase lá"
      title={
        <>
          Confira seu <em>e-mail</em>
        </>
      }
      subtitle="Para proteger sua conta, ela só é ativada depois que você confirmar que o e-mail é seu."
      aside={<AuthShowcase variant="register" />}
      footer={
        <>
          E-mail errado? <Link to="/criar-conta">Fazer o cadastro de novo</Link>
        </>
      }
    >
      <div className={styles.card}>
        <span className={styles.icon} aria-hidden="true">
          <MailCheck size={26} strokeWidth={1.6} />
        </span>
        <p>
          Enviamos um link de confirmação para <strong>{email}</strong>. Abra o e-mail do MyFinance e clique em <b>Confirmar meu cadastro</b>.
        </p>
        <p className={styles.hint}>O link vale por 24 horas. Se não encontrar, olhe também a caixa de spam ou promoções.</p>
      </div>

      <Button variant="secondary" block onClick={resend} disabled={wait > 0}>
        {wait > 0 ? `Reenviar em ${wait}s` : 'Reenviar o link'}
      </Button>
      {sent && <p className={styles.sent} role="status">Se o cadastro ainda estiver pendente, um link novo está a caminho.</p>}
    </AuthLayout>
  );
}
