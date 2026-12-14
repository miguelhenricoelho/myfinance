import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MailCheck } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout/AuthLayout';
import AuthShowcase from '../../components/AuthShowcase/AuthShowcase';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { api, parseApiError } from '../../services/api/api';
import { validateEmail } from '../../utils/validation/validation';
import styles from './ForgotPassword.module.css';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const problem = validateEmail(email);
    setError(problem);
    if (problem) return;

    setSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSentTo(email.trim());
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Recuperar acesso"
      title={
        <>
          Esqueceu a <em>senha?</em>
        </>
      }
      subtitle="Informe o e-mail da sua conta. Vamos mandar um link para você criar uma senha nova."
      aside={<AuthShowcase variant="login" />}
      footer={
        <>
          Lembrou? <Link to="/entrar">Voltar para o login</Link>
        </>
      }
    >
      {sentTo ? (
        <div className={styles.done} role="status">
          <span className={styles.icon} aria-hidden="true">
            <MailCheck size={24} strokeWidth={1.6} />
          </span>
          <p>
            Se houver uma conta com <strong>{sentTo}</strong>, o link para criar uma senha nova já está a caminho. Ele vale por 1 hora.
          </p>
          <button type="button" className={styles.again} onClick={() => setSentTo('')}>
            Usar outro e-mail
          </button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            placeholder="voce@email.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
            error={error}
            autoFocus
          />
          <Button type="submit" size="lg" block loading={submitting} iconRight={ArrowRight}>
            Enviar link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
