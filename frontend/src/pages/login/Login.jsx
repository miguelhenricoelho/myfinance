import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout/AuthLayout';
import AuthShowcase from '../../components/AuthShowcase/AuthShowcase';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { validateEmail } from '../../utils/validation/validation';
import styles from './Login.module.css';

export default function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((err) => ({ ...err, [field]: '' }));
  };

  // Protótipo navegável: valida os campos e abre o painel.
  // A integração com a API entra junto com a autenticação, numa próxima parte.
  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {
      email: validateEmail(form.email),
      password: form.password ? '' : 'Informe a senha.',
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    navigate('/app');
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

        <Button type="submit" size="lg" block iconRight={ArrowRight}>
          Entrar
        </Button>
      </form>
    </AuthLayout>
  );
}
