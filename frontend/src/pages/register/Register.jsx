import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout/AuthLayout';
import AuthShowcase from '../../components/AuthShowcase/AuthShowcase';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { passwordStrength, validateEmail, validateName, validatePassword } from '../../utils/validation/validation';
import styles from './Register.module.css';

const TODAY = new Date().toISOString().slice(0, 10);

const strengthLabels = ['Muito curta', 'Fraca', 'Razoável', 'Boa', 'Forte'];

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', birthDate: '' });
  const [errors, setErrors] = useState({});

  const strength = passwordStrength(form.password);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((err) => ({ ...err, [field]: '' }));
  };

  // Protótipo navegável: valida os campos e abre o painel.
  // A integração com a API entra junto com a autenticação, numa próxima parte.
  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {
      name: validateName(form.name),
      email: validateEmail(form.email),
      password: validatePassword(form.password),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    navigate('/app');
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

        <Button type="submit" size="lg" block iconRight={ArrowRight}>
          Criar minha conta
        </Button>
      </form>
    </AuthLayout>
  );
}
