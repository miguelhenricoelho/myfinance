import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { parseApiError } from '../../services/api/api';
import { formatMoney, parseMoneyInput, todayISO } from '../../utils/format/format';
import { invoiceName, referenceFor } from './cardColors';
import styles from './CreditCards.module.css';

const COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24];

/** RN054: mesma divisão do back (centavos que sobram vão nas primeiras parcelas) */
const split = (cents, count) => {
  const base = Math.floor(cents / count);
  return { first: base + (cents - base * count > 0 ? 1 : 0), rest: base };
};

export default function PurchaseForm({ card, categories, onClose, onSave }) {
  const [form, setForm] = useState({
    description: '',
    categoryId: categories.find((c) => c.name === 'Compras')?.id || categories[0]?.id || '',
    totalAmount: '',
    purchaseDate: todayISO(),
    installmentsCount: 1,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '', form: '' }));
  };

  const amount = parseMoneyInput(form.totalAmount);
  const cents = amount ? Math.round(Number(amount) * 100) : 0;
  const count = Number(form.installmentsCount);
  const parts = cents > 0 ? split(cents, count) : null;
  const firstInvoice = referenceFor(card.closingDay, form.purchaseDate);

  const submit = async (e) => {
    e.preventDefault();
    const next = {
      description: form.description.trim().length < 2 ? 'Descreva a compra.' : '',
      // RN052
      totalAmount: !amount ? 'Informe o valor.' : Number(amount) <= 0 ? 'O valor deve ser maior que zero.' : '',
      categoryId: form.categoryId ? '' : 'Escolha a categoria.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSaving(true);
    try {
      await onSave({ ...form, description: form.description.trim(), totalAmount: amount, creditCardId: card.id, installmentsCount: count });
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
      title="Nova compra no cartão"
      description={`${card.name} · disponível ${formatMoney(card.availableLimit)}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="purchase-form" loading={saving}>
            Registrar compra
          </Button>
        </>
      }
    >
      <form id="purchase-form" className={styles.stack} onSubmit={submit} noValidate>
        {errors.form && <p className={styles.formError}>{errors.form}</p>}
        <TextField label="Descrição" placeholder="Ex.: Notebook" value={form.description} onChange={(e) => set('description', e.target.value)} error={errors.description} />
        <div className={styles.row}>
          <TextField label="Valor total" prefix="R$" inputMode="decimal" placeholder="0,00" value={form.totalAmount} onChange={(e) => set('totalAmount', e.target.value)} error={errors.totalAmount} />
          <TextField as="select" label="Parcelas" value={form.installmentsCount} onChange={(e) => set('installmentsCount', e.target.value)}>
            {COUNTS.map((n) => (
              <option key={n} value={n}>
                {n === 1 ? 'À vista' : `${n}x`}
              </option>
            ))}
          </TextField>
        </div>
        <div className={styles.row}>
          <TextField as="select" label="Categoria" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)} error={errors.categoryId}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </TextField>
          <TextField type="date" label="Data da compra" value={form.purchaseDate} onChange={(e) => set('purchaseDate', e.target.value)} error={errors.purchaseDate} />
        </div>

        {parts && (
          <div className={styles.split} aria-live="polite">
            <b className="num">
              {count === 1
                ? formatMoney(cents / 100)
                : parts.first === parts.rest
                  ? `${count}x de ${formatMoney(parts.rest / 100)}`
                  : `1x de ${formatMoney(parts.first / 100)} + ${count - 1}x de ${formatMoney(parts.rest / 100)}`}
            </b>
            {firstInvoice && <span>Primeira parcela na fatura de {invoiceName(firstInvoice)}</span>}
          </div>
        )}
      </form>
    </Modal>
  );
}
