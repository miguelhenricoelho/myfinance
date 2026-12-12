import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import Segmented from '../../components/Segmented/Segmented';
import { parseApiError } from '../../services/api/api';
import { formatMoney, parseMoneyInput, todayISO } from '../../utils/format/format';
import styles from './Goals.module.css';

/** Aporte ou retirada de uma meta (RN066). */
export default function ContributionForm({ goal, initialType = 'deposit', onClose, onSave }) {
  const [form, setForm] = useState({ type: initialType, amount: '', movementDate: todayISO(), description: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '', form: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const amount = parseMoneyInput(form.amount);
    let amountError = '';
    if (!amount) amountError = 'Informe o valor.';
    else if (Number(amount) <= 0) amountError = 'O valor deve ser maior que zero.';
    else if (form.type === 'withdrawal' && Number(amount) > goal.savedAmount) amountError = `Disponível: ${formatMoney(goal.savedAmount)}`;
    setErrors({ amount: amountError });
    if (amountError) return;

    setSaving(true);
    try {
      await onSave({ ...form, amount, description: form.description.trim() });
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setErrors({ ...fields, form: Object.keys(fields).length ? '' : message });
      setSaving(false);
    }
  };

  const isDeposit = form.type === 'deposit';

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={goal.name}
      description={`Guardado até agora: ${formatMoney(goal.savedAmount)} de ${formatMoney(goal.targetAmount)}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="contribution-form" loading={saving}>
            {isDeposit ? 'Guardar' : 'Retirar'}
          </Button>
        </>
      }
    >
      <form id="contribution-form" className={styles.form} onSubmit={submit} noValidate>
        {errors.form && <p className={styles.formError}>{errors.form}</p>}
        <Segmented
          size="lg"
          label="Tipo"
          value={form.type}
          onChange={(v) => set('type', v)}
          options={[
            { value: 'deposit', label: 'Aporte', tone: 'receita' },
            { value: 'withdrawal', label: 'Retirada', tone: 'despesa' },
          ]}
        />
        <TextField
          label="Valor"
          prefix="R$"
          inputMode="decimal"
          placeholder="0,00"
          value={form.amount}
          onChange={(e) => set('amount', e.target.value)}
          error={errors.amount}
        />
        <TextField type="date" label="Data" value={form.movementDate} onChange={(e) => set('movementDate', e.target.value)} />
        <TextField label="Observação" optional value={form.description} onChange={(e) => set('description', e.target.value)} />
      </form>
    </Modal>
  );
}
