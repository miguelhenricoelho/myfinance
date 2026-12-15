import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { usersApi } from '../../services/users/users';
import { parseApiError } from '../../services/api/api';
import styles from './Profile.module.css';

const WHAT_GOES = ['Contas e saldos', 'Receitas, despesas e recorrências', 'Cartões, compras e faturas', 'Metas, orçamentos e transferências'];

/** Exclusão da conta (LGPD): mostra o que será apagado e pede a senha. */
export default function DeleteAccountDialog({ open, onClose, onDeleted }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const close = () => {
    setPassword('');
    setError('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError('Informe sua senha.');
      return;
    }
    setDeleting(true);
    try {
      await usersApi.deleteAccount(password);
      onDeleted();
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setError(fields.password || message);
      setDeleting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Excluir minha conta"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={close} data-autofocus>
            Voltar
          </Button>
          <Button type="submit" form="delete-form" className={styles.dangerBtn} loading={deleting}>
            Excluir para sempre
          </Button>
        </>
      }
    >
      <form id="delete-form" className={styles.dialogForm} onSubmit={submit} noValidate>
        <div className={styles.warning}>
          <TriangleAlert size={18} strokeWidth={1.8} aria-hidden="true" />
          <p>Isto não pode ser desfeito. Se quiser guardar uma cópia, baixe seus dados antes.</p>
        </div>
        <ul className={styles.goes}>
          {WHAT_GOES.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <TextField
          label="Sua senha"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError('');
          }}
          error={error}
        />
      </form>
    </Modal>
  );
}
