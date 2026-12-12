import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { parseApiError } from '../../services/api/api';
import { formatMoney, parseMoneyInput, todayISO } from '../../utils/format/format';
import styles from './Transfers.module.css';

export default function TransferForm({ accounts, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    sourceAccountId: accounts[0]?.id || '',
    destinationAccountId: accounts[1]?.id || '',
    amount: '',
    transferDate: todayISO(),
    description: '',
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '', form: '' }));
  };

  const amount = parseMoneyInput(form.amount);
  const source = accounts.find((a) => a.id === form.sourceAccountId);
  const destination = accounts.find((a) => a.id === form.destinationAccountId);
  const value = amount ? Number(amount) : 0;

  const submit = async (e) => {
    e.preventDefault();
    const next = {
      sourceAccountId: form.sourceAccountId ? '' : 'Escolha a conta de origem.',
      // RN058
      destinationAccountId: !form.destinationAccountId
        ? 'Escolha a conta de destino.'
        : form.destinationAccountId === form.sourceAccountId
          ? 'Escolha uma conta diferente da origem.'
          : '',
      // RN059
      amount: !amount ? 'Informe o valor.' : Number(amount) <= 0 ? 'O valor deve ser maior que zero.' : '',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSaving(true);
    try {
      await onSave({ ...form, amount });
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setErrors({ ...fields, form: Object.keys(fields).length ? '' : message });
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Nova transferência"
      description="Mova dinheiro entre suas contas. Não conta como receita nem como despesa."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="transfer-form" loading={saving}>
            Transferir
          </Button>
        </>
      }
    >
      <form id="transfer-form" className={styles.form} onSubmit={submit} noValidate>
        {errors.form && <p className={styles.formError}>{errors.form}</p>}

        <div className={styles.route}>
          <TextField as="select" label="De" value={form.sourceAccountId} onChange={(e) => set('sourceAccountId', e.target.value)} error={errors.sourceAccountId}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </TextField>
          <span className={styles.routeArrow} aria-hidden="true">
            <ArrowRight size={18} strokeWidth={1.8} />
          </span>
          <TextField
            as="select"
            label="Para"
            value={form.destinationAccountId}
            onChange={(e) => set('destinationAccountId', e.target.value)}
            error={errors.destinationAccountId}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id} disabled={a.id === form.sourceAccountId}>
                {a.name}
              </option>
            ))}
          </TextField>
        </div>

        <div className={styles.row}>
          <TextField
            label="Valor"
            prefix="R$"
            inputMode="decimal"
            placeholder="0,00"
            value={form.amount}
            onChange={(e) => set('amount', e.target.value)}
            error={errors.amount}
          />
          <TextField type="date" label="Data" value={form.transferDate} onChange={(e) => set('transferDate', e.target.value)} error={errors.transferDate} />
        </div>

        <TextField label="Descrição" optional placeholder="Ex.: Reserva do mês" value={form.description} onChange={(e) => set('description', e.target.value)} />

        {source && destination && source.id !== destination.id && value > 0 && (
          <div className={styles.preview}>
            <div>
              <span>{source.name}</span>
              <b className="num">
                {formatMoney(source.balance)} <ArrowRight size={13} strokeWidth={2} /> {formatMoney(source.balance - value)}
              </b>
            </div>
            <div>
              <span>{destination.name}</span>
              <b className="num">
                {formatMoney(destination.balance)} <ArrowRight size={13} strokeWidth={2} /> {formatMoney(destination.balance + value)}
              </b>
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}
