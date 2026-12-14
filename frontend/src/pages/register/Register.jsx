import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout/AuthLayout';
import AuthShowcase from '../../components/AuthShowcase/AuthShowcase';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { useAuth } from '../../contexts/auth/useAuth';
import { parseApiError } from '../../services/api/api';
import { passwordStrength, validateEmail, validateName, validatePassword } from '../../utils/validation/validation';
import styles from './Register.module.css';

const TODAY = new Date().toISOString().slice(0, 10);

const strengthLabels = ['Muito curta', 'Fraca', 'Razoável', 'Boa', 'Forte'];

export default function Register() {
  const { signUp } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', birthDate: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const strength = passwordStrength(form.password);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((err) => ({ ...err, [field]: '' }));
    if (formError) setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      name: validateName(form.name),
      email: validateEmail(form.email),
      password: validatePassword(form.password),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setSubmitting(true);
    try {
      const result = await signUp({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim() || undefined,
        birthDate: form.birthDate || undefined,
      });
      // A conta só é ativada depois de confirmar o e-mail
      if (result.verificationRequired) navigate('/confirme-seu-email', { replace: true, state: { email: result.email } });
    } catch (err) {
      const { message, fields, code } = parseApiError(err);
      if (code === 'EMAIL_PENDING') {
        navigate('/confirme-seu-email', { replace: true, state: { email: form.email.trim().toLowerCase(), resent: true } });
        return;
      }
      setErrors(fields);
      setFormError(Object.keys(fields).length ? '' : message);
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Leva menos de um minuto"
      title={
        <>
          Crie sua <em>conta</em>
        </>
      }
      subtitle="Organize receitas, despesas e metas num lugar só."
      aside={<AuthShowcase variant="register" />}
      footer={
        <>
          Já tem conta? <Link to="/entrar">Entrar</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={styles.alert} role="alert">
            {formError}
          </div>
        )}

        <TextField
          label="Nome completo"
          autoComplete="name"
          placeholder="Como você se chama?"
          value={form.name}
          onChange={update('name')}
          error={errors.name}
          autoFocus
        />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder="voce@email.com"
          value={form.email}
          onChange={update('email')}
          error={errors.email}
        />

        <div>
          <TextField
            label="Senha"
            type="password"
            autoComplete="new-password"
            placeholder="No mínimo 8 caracteres"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
          />
          {form.password && !errors.password && (
            <div className={styles.strength} data-level={strength}>
              <div className={styles.meter} aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <i key={step} className={step <= strength ? styles.on : ''} />
                ))}
              </div>
              <span>{form.password.length < 8 ? strengthLabels[0] : strengthLabels[strength]}</span>
            </div>
          )}
        </div>

        <div className={styles.row}>
          <TextField
            label="Telefone"
            type="tel"
            autoComplete="tel"
            placeholder="(85) 99999-0000"
            value={form.phone}
            onChange={update('phone')}
            error={errors.phone}
            optional
          />
          <TextField
            label="Nascimento"
            type="date"
            autoComplete="bday"
            value={form.birthDate}
            onChange={update('birthDate')}
            error={errors.birthDate}
            max={TODAY}
            optional
          />
        </div>

        <Button type="submit" size="lg" block loading={submitting} iconRight={ArrowRight}>
          Criar minha conta
        </Button>
      </form>
    </AuthLayout>
  );
}
