import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout/AuthLayout';
import AuthShowcase from '../../components/AuthShowcase/AuthShowcase';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { useAuth } from '../../contexts/auth/useAuth';
import { api, parseApiError } from '../../services/api/api';
import { validateEmail } from '../../utils/validation/validation';
import styles from './Login.module.css';

export default function Login() {
  const { signIn } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // E-mail ainda não confirmado: mostra a opção de reenviar o link
  const [pendingEmail, setPendingEmail] = useState('');
  const [resent, setResent] = useState(false);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((err) => ({ ...err, [field]: '' }));
    if (formError) setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      email: validateEmail(form.email),
      password: form.password ? '' : 'Informe a senha.',
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    try {
      // O redirecionamento acontece no PublicOnlyRoute assim que a sessão começa
      await signIn({ email: form.email.trim(), password: form.password });
    } catch (err) {
      const { message, fields, code } = parseApiError(err);
      setErrors(fields);
      setFormError(message);
      setPendingEmail(code === 'EMAIL_NOT_VERIFIED' ? form.email.trim() : '');
      setResent(false);
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Bem-vindo de volta"
      title={
        <>
          Entre na sua <em>conta</em>
        </>
      }
      subtitle="Continue de onde parou: saldos, contas a pagar e metas estão esperando por você."
      aside={<AuthShowcase variant="login" />}
      footer={
        <>
          Ainda não tem conta? <Link to="/criar-conta">Criar conta grátis</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={`${styles.alert} ${pendingEmail ? styles.pending : ''}`} role="alert">
            {formError}
            {pendingEmail && (
              <button
                type="button"
                className={styles.resend}
                disabled={resent}
                onClick={async () => {
                  await api.post('/auth/resend-verification', { email: pendingEmail }).catch(() => {});
                  setResent(true);
                }}
              >
                {resent ? 'Link reenviado. Confira seu e-mail.' : 'Reenviar o link de confirmação'}
              </button>
            )}
          </div>
        )}

        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder="voce@email.com"
          value={form.email}
          onChange={update('email')}
          error={errors.email}
          autoFocus
        />
        <TextField
          label="Senha"
          type="password"
          autoComplete="current-password"
          placeholder="Sua senha"
          value={form.password}
          onChange={update('password')}
          error={errors.password}
        />
        <Link to="/esqueci-senha" className={styles.forgot}>
          Esqueci minha senha
        </Link>

        <Button type="submit" size="lg" block loading={submitting} iconRight={ArrowRight}>
          Entrar
        </Button>
      </form>
    </AuthLayout>
  );
}
