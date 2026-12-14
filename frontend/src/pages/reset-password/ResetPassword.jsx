import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout/AuthLayout';
import AuthShowcase from '../../components/AuthShowcase/AuthShowcase';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { useAuth } from '../../contexts/auth/useAuth';
import { api, parseApiError } from '../../services/api/api';
import { validatePassword } from '../../utils/validation/validation';
import styles from './ResetPassword.module.css';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { acceptSession } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(token ? '' : 'Link incompleto. Abra de novo o link do e-mail.');
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((err) => ({ ...err, [field]: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {
      password: validatePassword(form.password),
      confirm: form.confirm === form.password ? '' : 'As senhas não são iguais.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/reset-password', { token, password: form.password });
      acceptSession(data);
      navigate('/app', { replace: true });
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setErrors(fields);
      setFormError(message);
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Senha nova"
      title={
        <>
          Crie uma senha <em>nova</em>
        </>
      }
      subtitle="Use pelo menos 8 caracteres. Depois de salvar, você já entra na sua conta."
      aside={<AuthShowcase variant="login" />}
      footer={
        <>
          O link expirou? <Link to="/esqueci-senha">Pedir outro</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        {formError && (
          <div className={styles.alert} role="alert">
            {formError}
          </div>
        )}
        <TextField label="Senha nova" type="password" autoComplete="new-password" value={form.password} onChange={update('password')} error={errors.password} autoFocus />
        <TextField label="Repita a senha" type="password" autoComplete="new-password" value={form.confirm} onChange={update('confirm')} error={errors.confirm} />
        <Button type="submit" size="lg" block loading={submitting} disabled={!token} iconRight={ArrowRight}>
          Salvar e entrar
        </Button>
      </form>
    </AuthLayout>
  );
}
