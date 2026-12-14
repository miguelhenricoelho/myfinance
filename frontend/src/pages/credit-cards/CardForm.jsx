import { useState } from 'react';
import { Check } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { parseApiError } from '../../services/api/api';
import { BANKS, findBank } from '../../utils/banks/banks';
import { moneyToInput, parseMoneyInput } from '../../utils/format/format';
import CardFace from './CardFace';
import { CARD_COLORS } from './cardColors';
import styles from './CreditCards.module.css';

const days = Array.from({ length: 31 }, (_, i) => i + 1);

export default function CardForm({ card, accounts, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    name: card?.name || '',
    institution: card?.institution || '',
    creditLimit: card ? moneyToInput(card.creditLimit) : '',
    closingDay: card?.closingDay || 3,
    dueDay: card?.dueDay || 10,
    accountId: card?.account?.id || accounts[0]?.id || '',
    color: card?.color || '',
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '', form: '' }));
  };

  // Sem cor escolhida, o cartão usa a cor do banco
  const bank = findBank(form.institution, form.name);
  const color = form.color || bank?.color || CARD_COLORS[0];
  const limit = parseMoneyInput(form.creditLimit);

  const submit = async (e) => {
    e.preventDefault();
    const next = {
      name: form.name.trim().length < 2 ? 'Dê um nome para o cartão.' : '',
      // RN045
      creditLimit: !limit ? 'Informe o limite.' : Number(limit) <= 0 ? 'O limite deve ser maior que zero.' : '',
      dueDay: Number(form.dueDay) === Number(form.closingDay) ? 'O vencimento precisa ser em outro dia.' : '',
      accountId: form.accountId ? '' : 'Escolha a conta que paga a fatura.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSaving(true);
    try {
      await onSave({
        name: form.name.trim(),
        institution: form.institution.trim(),
        creditLimit: limit,
        closingDay: Number(form.closingDay),
        dueDay: Number(form.dueDay),
        accountId: form.accountId,
        color,
      });
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setErrors({ ...fields, form: Object.keys(fields).length ? '' : message });
      setSaving(false);
    }
  };

  const preview = {
    name: form.name.trim() || 'Nome do cartão',
    institution: form.institution.trim(),
    color,
    creditLimit: Number(limit) || 0,
    usedLimit: card?.usedLimit || 0,
    availableLimit: (Number(limit) || 0) - (card?.usedLimit || 0),
    closingDay: form.closingDay,
    dueDay: form.dueDay,
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={card ? 'Editar cartão' : 'Novo cartão'}
      description={card ? 'Mudar fechamento ou vencimento vale para as próximas faturas.' : 'As compras entram na fatura conforme o dia de fechamento.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="card-form" loading={saving}>
            {card ? 'Salvar' : 'Cadastrar cartão'}
          </Button>
        </>
      }
    >
      <form id="card-form" className={styles.cardForm} onSubmit={submit} noValidate>
        <div className={styles.formPreview}>
          <CardFace card={preview} size="sm" />
        </div>
        <div className={styles.formFields}>
          {errors.form && <p className={styles.formError}>{errors.form}</p>}
          <div className={styles.row}>
            <TextField label="Nome" placeholder="Ex.: Nubank Roxinho" value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />
            <TextField
              label="Banco"
              placeholder="Ex.: Nubank"
              value={form.institution}
              onChange={(e) => set('institution', e.target.value)}
              list="card-banks"
              autoComplete="off"
              optional
            />
            <datalist id="card-banks">
              {BANKS.map((b) => (
                <option key={b.name} value={b.name} />
              ))}
            </datalist>
          </div>
          <TextField label="Limite total" prefix="R$" inputMode="decimal" placeholder="0,00" value={form.creditLimit} onChange={(e) => set('creditLimit', e.target.value)} error={errors.creditLimit} />
          <div className={styles.row}>
            <TextField as="select" label="Fecha no dia" value={form.closingDay} onChange={(e) => set('closingDay', e.target.value)}>
              {days.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </TextField>
            <TextField as="select" label="Vence no dia" value={form.dueDay} onChange={(e) => set('dueDay', e.target.value)} error={errors.dueDay}>
              {days.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </TextField>
          </div>
          <TextField as="select" label="Conta que paga a fatura" value={form.accountId} onChange={(e) => set('accountId', e.target.value)} error={errors.accountId}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </TextField>
          <fieldset className={styles.colors}>
            <legend>Cor {bank && !form.color && <span>· do {bank.name}</span>}</legend>
            <div>
              {[...new Set([bank?.color, ...CARD_COLORS].filter(Boolean))].map((c) => (
                <button
                  key={c}
                  type="button"
                  className={styles.swatch}
                  style={{ background: c }}
                  aria-label={`Cor ${c}`}
                  aria-pressed={color === c}
                  onClick={() => set('color', c)}
                >
                  {color === c && <Check size={14} strokeWidth={3} />}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </form>
    </Modal>
  );
}
