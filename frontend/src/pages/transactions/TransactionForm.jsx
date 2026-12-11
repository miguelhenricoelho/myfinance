import { useMemo, useState } from 'react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import Segmented from '../../components/Segmented/Segmented';
import { parseApiError } from '../../services/api/api';
import { moneyToInput, parseMoneyInput, todayISO } from '../../utils/format/format';
import styles from './Transactions.module.css';

const settledWord = (type) => (type === 'income' ? 'recebida' : 'paga');

/** Criar ou editar receita/despesa. */
export default function TransactionForm({ transaction, initialType = 'expense', accounts, categories, onClose, onSave }) {
  const editing = Boolean(transaction);
  const locked = editing && transaction.status !== 'pending'; // já mexeu no saldo

  const [form, setForm] = useState(() => ({
    type: transaction?.type || initialType,
    description: transaction?.description || '',
    amount: transaction ? moneyToInput(transaction.amount) : '',
    categoryId: transaction?.category?.id || '',
    accountId: transaction?.account?.id || accounts[0]?.id || '',
    competenceDate: transaction?.competenceDate || todayISO(),
    dueDate: transaction?.dueDate || '',
    notes: transaction?.notes || '',
    settled: false,
    paymentDate: todayISO(),
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // RN025/RN033: só categorias do mesmo tipo; RN022: só as ativas (mais a atual, ao editar)
  const options = useMemo(
    () => categories.filter((c) => c.type === form.type && (c.status === 'active' || c.id === form.categoryId)),
    [categories, form.type, form.categoryId],
  );

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value, ...(field === 'type' && { categoryId: '' }) }));
    setErrors((e) => ({ ...e, [field]: '', form: '' }));
  };

  const validate = () => {
    const amount = parseMoneyInput(form.amount);
    const next = {
      description: form.description.trim() ? '' : 'Informe a descrição.',
      amount: !amount ? 'Informe o valor.' : Number(amount) <= 0 ? 'O valor deve ser maior que zero.' : '',
      categoryId: form.categoryId ? '' : 'Escolha uma categoria.',
      accountId: form.accountId ? '' : 'Escolha a conta.',
      competenceDate: form.competenceDate ? '' : 'Informe a data.',
      paymentDate: form.settled && !form.paymentDate ? 'Informe a data de pagamento.' : '',
    };
    setErrors(next);
    return Object.values(next).some(Boolean) ? null : amount;
  };

  const submit = async (e) => {
    e.preventDefault();
    const amount = validate();
    if (!amount) return;

    let payload;
    if (locked) {
      payload = { description: form.description.trim(), categoryId: form.categoryId, notes: form.notes };
    } else {
      payload = {
        description: form.description.trim(),
        amount,
        categoryId: form.categoryId,
        accountId: form.accountId,
        competenceDate: form.competenceDate,
        dueDate: form.dueDate || (editing ? null : undefined),
        notes: form.notes,
      };
      if (!editing) {
        payload.type = form.type;
        payload.settled = form.settled;
        if (form.settled) payload.paymentDate = form.paymentDate;
      }
    }

    setSaving(true);
    try {
      await onSave(payload);
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setErrors({ ...fields, form: Object.keys(fields).length ? '' : message });
      setSaving(false);
    }
  };

  const isIncome = form.type === 'income';
  const title = editing ? 'Editar lançamento' : isIncome ? 'Nova receita' : 'Nova despesa';

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="transaction-form" loading={saving}>
            {editing ? 'Salvar' : isIncome ? 'Lançar receita' : 'Lançar despesa'}
          </Button>
        </>
      }
    >
      <form id="transaction-form" className={styles.form} onSubmit={submit} noValidate>
        {errors.form && <p className={styles.formError}>{errors.form}</p>}
        {locked && (
          <p className={styles.notice}>
            Este lançamento já foi {settledWord(form.type)} e mexeu no saldo. Dá para mudar a descrição, a categoria e as observações. Para mudar valor,
            conta ou datas, cancele e lance de novo.
          </p>
        )}

        {!editing && (
          <Segmented
            size="lg"
            label="Tipo"
            value={form.type}
            onChange={(v) => set('type', v)}
            options={[
              { value: 'expense', label: 'Despesa', tone: 'despesa' },
              { value: 'income', label: 'Receita', tone: 'receita' },
            ]}
          />
        )}

        <div className={styles.row}>
          <TextField
            label="Descrição"
            placeholder={isIncome ? 'Ex.: Salário de dezembro' : 'Ex.: Aluguel'}
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            error={errors.description}
            className={styles.grow}
          />
          <TextField
            label="Valor"
            prefix="R$"
            inputMode="decimal"
            placeholder="0,00"
            value={form.amount}
            onChange={(e) => set('amount', e.target.value)}
            error={errors.amount}
            disabled={locked}
          />
        </div>

        <div className={styles.row}>
          <TextField as="select" label="Categoria" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)} error={errors.categoryId}>
            <option value="">Escolha…</option>
            {options.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </TextField>
          <TextField
            as="select"
            label="Conta"
            value={form.accountId}
            onChange={(e) => set('accountId', e.target.value)}
            error={errors.accountId}
            disabled={locked}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </TextField>
        </div>

        <div className={styles.row}>
          <TextField
            type="date"
            label="Competência"
            hint="Mês a que o lançamento pertence."
            value={form.competenceDate}
            onChange={(e) => set('competenceDate', e.target.value)}
            error={errors.competenceDate}
            disabled={locked}
          />
          <TextField
            type="date"
            label="Vencimento"
            optional
            value={form.dueDate}
            onChange={(e) => set('dueDate', e.target.value)}
            error={errors.dueDate}
            disabled={locked}
          />
        </div>

        {!editing && (
          <div className={styles.settle}>
            <label className={styles.check}>
              <input type="checkbox" checked={form.settled} onChange={(e) => set('settled', e.target.checked)} />
              <span className={styles.box} aria-hidden="true" />
              Já foi {settledWord(form.type)}
            </label>
            {form.settled && (
              <TextField
                type="date"
                label={isIncome ? 'Recebida em' : 'Paga em'}
                value={form.paymentDate}
                onChange={(e) => set('paymentDate', e.target.value)}
                error={errors.paymentDate}
              />
            )}
          </div>
        )}

        <TextField as="textarea" label="Observações" optional value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} />
      </form>
    </Modal>
  );
}
