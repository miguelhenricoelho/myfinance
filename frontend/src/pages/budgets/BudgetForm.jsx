import { useMemo, useState } from 'react';
import Modal from '../../components/Modal/Modal';
import Button from '../../components/Button/Button';
import CategoryIcon from '../../components/CategoryIcon/CategoryIcon';
import { parseApiError } from '../../services/api/api';
import { formatMoney, moneyToInput, parseMoneyInput } from '../../utils/format/format';
import styles from './Budgets.module.css';

/**
 * Limites por categoria (RN070). Só as categorias com valor preenchido entram no orçamento.
 * "base" pré-preenche os campos: o orçamento atual (edição) ou o do mês anterior (cópia).
 */
export default function BudgetForm({ title, categories, base, copiedFrom, onClose, onSave }) {
  const initial = useMemo(() => Object.fromEntries((base?.items || []).map((i) => [i.categoryId, moneyToInput(i.limit)])), [base]);
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (id, value) => {
    setValues((v) => ({ ...v, [id]: value }));
    setErrors((e) => ({ ...e, [id]: '' }));
    setFormError('');
  };

  const parsed = Object.entries(values)
    .filter(([, v]) => String(v).trim() !== '')
    .map(([categoryId, v]) => ({ categoryId, limitAmount: parseMoneyInput(v) }));
  const total = parsed.reduce((acc, i) => acc + (i.limitAmount ? Math.round(Number(i.limitAmount) * 100) : 0), 0) / 100;

  const submit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    parsed.forEach((i) => {
      if (!i.limitAmount || Number(i.limitAmount) <= 0) nextErrors[i.categoryId] = 'Valor inválido';
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (!parsed.length) {
      setFormError('Defina o limite de pelo menos uma categoria.');
      return;
    }

    setSaving(true);
    try {
      await onSave(parsed);
    } catch (err) {
      setFormError(parseApiError(err).message);
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={title}
      description={
        copiedFrom
          ? `Os limites vieram do orçamento de ${copiedFrom}. Ajuste o que quiser. Deixe em branco as categorias sem limite.`
          : 'Defina quanto quer gastar em cada categoria. Deixe em branco as que não quer controlar.'
      }
      footer={
        <>
          <span className={styles.formTotal}>
            Total <b className="num">{formatMoney(total)}</b>
          </span>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="budget-form" loading={saving}>
            Salvar orçamento
          </Button>
        </>
      }
    >
      <form id="budget-form" onSubmit={submit} noValidate>
        {formError && <p className={styles.formError}>{formError}</p>}
        <ul className={styles.limits}>
          {categories.map((c) => (
            <li key={c.id}>
              <CategoryIcon icon={c.icon} color={c.color} size="sm" />
              <label htmlFor={`limit-${c.id}`}>{c.name}</label>
              <div className={`${styles.money} ${errors[c.id] ? styles.invalid : ''}`}>
                <span aria-hidden="true">R$</span>
                <input
                  id={`limit-${c.id}`}
                  inputMode="decimal"
                  placeholder="—"
                  value={values[c.id] || ''}
                  onChange={(e) => set(c.id, e.target.value)}
                  aria-invalid={Boolean(errors[c.id])}
                />
              </div>
            </li>
          ))}
        </ul>
      </form>
    </Modal>
  );
}
