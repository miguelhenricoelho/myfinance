import { useState } from 'react';
import { Check } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { parseApiError } from '../../services/api/api';
import { moneyToInput, parseMoneyInput } from '../../utils/format/format';
import { GOAL_COLORS } from './goalColors';
import styles from './Goals.module.css';

export default function GoalForm({ goal, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    name: goal?.name || '',
    description: goal?.description || '',
    targetAmount: goal ? moneyToInput(goal.targetAmount) : '',
    deadline: goal?.deadline || '',
    color: goal?.color || GOAL_COLORS[0],
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '', form: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const target = parseMoneyInput(form.targetAmount);
    const next = {
      name: form.name.trim().length < 2 ? 'Dê um nome para a meta.' : '',
      // RN063
      targetAmount: !target ? 'Informe o valor.' : Number(target) <= 0 ? 'O valor deve ser maior que zero.' : '',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSaving(true);
    try {
      await onSave({
        name: form.name.trim(),
        description: form.description.trim(),
        targetAmount: target,
        deadline: form.deadline || (goal ? null : undefined),
        color: form.color,
      });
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
      title={goal ? 'Editar meta' : 'Nova meta'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="goal-form" loading={saving}>
            {goal ? 'Salvar' : 'Criar meta'}
          </Button>
        </>
      }
    >
      <form id="goal-form" className={styles.form} onSubmit={submit} noValidate>
        {errors.form && <p className={styles.formError}>{errors.form}</p>}
        <TextField label="Nome" placeholder="Ex.: Reserva de emergência" value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />
        <div className={styles.row}>
          <TextField
            label="Quanto quer juntar"
            prefix="R$"
            inputMode="decimal"
            placeholder="0,00"
            value={form.targetAmount}
            onChange={(e) => set('targetAmount', e.target.value)}
            error={errors.targetAmount}
          />
          <TextField type="date" label="Até quando" optional value={form.deadline} onChange={(e) => set('deadline', e.target.value)} error={errors.deadline} />
        </div>
        <TextField as="textarea" label="Descrição" optional value={form.description} onChange={(e) => set('description', e.target.value)} />
        <fieldset className={styles.fieldset}>
          <legend>Cor</legend>
          <div className={styles.colors}>
            {GOAL_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={styles.swatch}
                style={{ background: color }}
                onClick={() => set('color', color)}
                aria-label={`Cor ${color}`}
                aria-pressed={form.color === color}
              >
                {form.color === color && <Check size={15} strokeWidth={2.6} />}
              </button>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
