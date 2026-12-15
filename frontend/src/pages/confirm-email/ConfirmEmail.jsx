import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CircleAlert } from 'lucide-react';
import Logo from '../../components/Logo/Logo';
import Button from '../../components/Button/Button';
import { useAuth } from '../../contexts/auth/useAuth';
import { api, parseApiError } from '../../services/api/api';
import styles from './ConfirmEmail.module.css';

/** Página aberta pelo link do e-mail: confirma o cadastro e já entra no app. */
export default function ConfirmEmail() {
  const [params] = useSearchParams();
  const { acceptSession } = useAuth();
  const navigate = useNavigate();
  const token = params.get('token');
  const [error, setError] = useState(token ? '' : 'Link incompleto. Abra de novo o link do e-mail.');
  const started = useRef(false);

  useEffect(() => {
    // O StrictMode monta duas vezes em desenvolvimento: o link só pode ser usado uma vez
    if (started.current || !token) return;
    started.current = true;

    api
      .post('/auth/verify-email', { token })
      .then(({ data }) => {
        acceptSession(data, { welcome: !data.emailChanged });
        navigate(data.emailChanged ? '/app/perfil' : '/app', { replace: true });
      })
      .catch((err) => setError(parseApiError(err).message));
  }, [token, acceptSession, navigate]);

  return (
    <main className={styles.page}>
      <Logo />
      {!error ? (
        <div className={styles.box} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          <h1>Confirmando seu e-mail…</h1>
        </div>
      ) : (
        <div className={styles.box}>
          <span className={styles.icon} aria-hidden="true">
            <CircleAlert size={26} strokeWidth={1.6} />
          </span>
          <h1>Não deu para confirmar</h1>
          <p>{error}</p>
          <Button to="/entrar">Ir para o login</Button>
          <Link to="/criar-conta" className={styles.link}>
            Criar a conta de novo
          </Link>
        </div>
      )}
    </main>
  );
}
