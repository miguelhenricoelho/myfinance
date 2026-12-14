import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { parseApiError } from '../../services/api/api';
import { FREQUENCIES } from '../../services/recurrences/recurrences';
import { moneyToInput, parseMoneyInput, todayISO } from '../../utils/format/format';
import styles from './Recurrences.module.css';

const days = Array.from({ length: 31 }, (_, i) => i + 1);

/** Criar ou editar recorrência. Na edição, frequência e início não mudam (crie outra). */
export default function RecurrenceForm({ recurrence, accounts, categories, onClose, onSave }) {
  const editing = Boolean(recurrence);
  const [form, setForm] = useState(() => ({
    description: recurrence?.description || '',
    amount: recurrence ? moneyToInput(recurrence.amount) : '',
    accountId: recurrence?.account?.id || accounts[0]?.id || '',
    categoryId: recurrence?.category?.id || categories.find((c) => c.name === 'Moradia')?.id || categories[0]?.id || '',
    frequency: recurrence?.frequency || 'monthly',
    startDate: recurrence?.startDate || todayISO(),
    endDate: recurrence?.endDate || '',
    dueDay: recurrence?.dueDay || Number(todayISO().slice(8)),
    applyToPending: false,
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '', form: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const amount = parseMoneyInput(form.amount);
    const next = {
      description: form.description.trim().length < 2 ? 'Descreva a despesa.' : '',
      amount: !amount ? 'Informe o valor.' : Number(amount) <= 0 ? 'O valor deve ser maior que zero.' : '',
      endDate: form.endDate && form.endDate < form.startDate ? 'A data final precisa ser depois do início.' : '',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    const monthly = form.frequency !== 'weekly';
    const payload = editing
      ? {
          description: form.description.trim(),
          amount,
          accountId: form.accountId,
          categoryId: form.categoryId,
          endDate: form.endDate || null,
          ...(monthly && { dueDay: Number(form.dueDay) }),
          applyToPending: form.applyToPending,
        }
      : {
          description: form.description.trim(),
          amount,
          accountId: form.accountId,
          categoryId: form.categoryId,
          frequency: form.frequency,
          startDate: form.startDate,
          endDate: form.endDate || undefined,
          ...(monthly && { dueDay: Number(form.dueDay) }),
        };

    setSaving(true);
    try {
      await onSave(payload);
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
      title={editing ? 'Editar recorrência' : 'Nova despesa recorrente'}
      description={editing ? undefined : 'O MyFinance lança cada ocorrência sozinho, como despesa pendente, 30 dias antes do vencimento.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="recurrence-form" loading={saving}>
            {editing ? 'Salvar' : 'Criar recorrência'}
          </Button>
        </>
      }
    >
      <form id="recurrence-form" className={styles.form} onSubmit={submit} noValidate>
        {errors.form && <p className={styles.formError}>{errors.form}</p>}
        <TextField label="Descrição" placeholder="Ex.: Aluguel, Internet, Academia" value={form.description} onChange={(e) => set('description', e.target.value)} error={errors.description} />
        <div className={styles.row}>
          <TextField label="Valor" prefix="R$" inputMode="decimal" placeholder="0,00" value={form.amount} onChange={(e) => set('amount', e.target.value)} error={errors.amount} />
          <TextField as="select" label="Frequência" value={form.frequency} onChange={(e) => set('frequency', e.target.value)} disabled={editing}>
            {Object.entries(FREQUENCIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </TextField>
        </div>
        <div className={styles.row}>
          <TextField type="date" label={form.frequency === 'weekly' ? 'Primeira data' : 'Começa em'} value={form.startDate} onChange={(e) => set('startDate', e.target.value)} disabled={editing} error={errors.startDate} />
          {form.frequency !== 'weekly' ? (
            <TextField as="select" label="Vence todo dia" value={form.dueDay} onChange={(e) => set('dueDay', e.target.value)} hint="Em meses curtos, vale o último dia.">
              {days.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </TextField>
          ) : (
            <TextField type="date" label="Termina em" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} error={errors.endDate} optional />
          )}
        </div>
        {form.frequency !== 'weekly' && (
          <TextField type="date" label="Termina em" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} error={errors.endDate} optional hint="Deixe em branco para não ter fim." />
        )}
        <div className={styles.row}>
          <TextField as="select" label="Categoria" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)} error={errors.categoryId}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </TextField>
          <TextField as="select" label="Conta" value={form.accountId} onChange={(e) => set('accountId', e.target.value)} error={errors.accountId}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </TextField>
        </div>

        {editing && (
          // RN044: escolher se a mudança vale também para o que já foi lançado
          <label className={styles.check}>
            <input type="checkbox" checked={form.applyToPending} onChange={(e) => set('applyToPending', e.target.checked)} />
            <span>
              Aplicar também às ocorrências já lançadas e ainda não pagas
              <small>Sem marcar, a mudança vale só para as próximas.</small>
            </span>
          </label>
        )}
      </form>
    </Modal>
  );
}
