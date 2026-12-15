import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { usersApi } from '../../services/users/users';
import { parseApiError } from '../../services/api/api';
import styles from './Profile.module.css';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Troca de e-mail: pede o endereço novo e a senha. Com o envio ligado, o novo só vale depois do link. */
export default function ChangeEmailDialog({ open, currentEmail, onClose, onChanged }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const close = () => {
    setForm({ email: '', password: '' });
    setErrors({});
    onClose();
  };

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const email = form.email.trim().toLowerCase();
    const next = {
      email: !EMAIL.test(email) ? 'Informe um e-mail válido.' : email === currentEmail ? 'Este já é o seu e-mail.' : '',
      password: form.password ? '' : 'Informe sua senha.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSaving(true);
    try {
      const result = await usersApi.changeEmail({ email, password: form.password });
      onChanged(result);
      close();
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setErrors(Object.keys(fields).length ? fields : { email: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Alterar e-mail"
      description="O e-mail é o seu login. Por segurança, confirme com a sua senha."
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" form="email-form" loading={saving}>
            Alterar e-mail
          </Button>
        </>
      }
    >
      <form id="email-form" className={styles.dialogForm} onSubmit={submit} noValidate>
        <p className={styles.current}>
          E-mail atual <b>{currentEmail}</b>
        </p>
        <TextField label="Novo e-mail" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <TextField
          label="Sua senha"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
        />
      </form>
    </Modal>
  );
}
