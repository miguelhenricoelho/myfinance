import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import { parseApiError } from '../../services/api/api';
import { todayISO } from '../../utils/format/format';
import styles from './Transactions.module.css';

/** Confirma o pagamento (despesa) ou o recebimento (receita): é aqui que o saldo muda. */
export default function SettleDialog({ transaction, accounts, onClose, onConfirm }) {
  const isIncome = transaction.type === 'income';
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [accountId, setAccountId] = useState(transaction.account?.id || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!paymentDate) {
      setError('Informe a data.');
      return;
    }
    setSaving(true);
    try {
      await onConfirm({ paymentDate, accountId });
    } catch (err) {
      setError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={isIncome ? 'Registrar recebimento' : 'Registrar pagamento'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Voltar
          </Button>
          <Button type="submit" form="settle-form" loading={saving}>
            {isIncome ? 'Confirmar recebimento' : 'Confirmar pagamento'}
          </Button>
        </>
      }
    >
      <form id="settle-form" className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.settleHead}>
          <span>{transaction.description}</span>
          <Money value={transaction.amount} size="md" tone={isIncome ? 'receita' : undefined} />
        </div>
        {error && <p className={styles.formError}>{error}</p>}
        <TextField type="date" label={isIncome ? 'Recebida em' : 'Paga em'} value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
        <TextField
          as="select"
          label={isIncome ? 'Entrou na conta' : 'Saiu da conta'}
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </TextField>
        <p className={styles.hint}>
          {isIncome ? 'O valor vai ser somado ao saldo dessa conta.' : 'O valor vai sair do saldo dessa conta.'}
        </p>
      </form>
    </Modal>
  );
}
