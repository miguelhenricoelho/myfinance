import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import { parseApiError } from '../../services/api/api';
import { todayISO } from '../../utils/format/format';
import { invoiceName } from './cardColors';
import styles from './CreditCards.module.css';

/** RN050: o pagamento sai de uma conta, de uma vez só. */
export default function PayInvoiceDialog({ invoice, card, accounts, onClose, onConfirm }) {
  const [form, setForm] = useState({ paymentDate: todayISO(), accountId: card.account?.id || accounts[0]?.id || '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onConfirm(form);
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
      title="Pagar fatura"
      description={`${card.name} · ${invoiceName(invoice)}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="pay-invoice" loading={saving}>
            Confirmar pagamento
          </Button>
        </>
      }
    >
      <form id="pay-invoice" className={styles.stack} onSubmit={submit} noValidate>
        {error && <p className={styles.formError}>{error}</p>}
        <div className={styles.payTotal}>
          <span>Valor da fatura</span>
          <Money value={invoice.total} size="lg" />
        </div>
        <TextField as="select" label="Pagar com a conta" value={form.accountId} onChange={(e) => setForm((f) => ({ ...f, accountId: e.target.value }))}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </TextField>
        <TextField type="date" label="Data do pagamento" value={form.paymentDate} onChange={(e) => setForm((f) => ({ ...f, paymentDate: e.target.value }))} />
        <p className={styles.note}>Sai uma única vez da conta escolhida. As compras continuam contando nos relatórios pela categoria de cada uma.</p>
      </form>
    </Modal>
  );
}
