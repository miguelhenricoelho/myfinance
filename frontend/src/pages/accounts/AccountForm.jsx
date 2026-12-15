import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import { ACCOUNT_TYPES } from '../../services/accounts/accounts';
import { parseApiError } from '../../services/api/api';
import { moneyToInput, parseMoneyInput } from '../../utils/format/format';
import { BANKS, findBank, readableOn } from '../../utils/banks/banks';
import { TYPE_ICONS } from './accountIcons';
import styles from './Accounts.module.css';

const empty = { name: '', type: 'checking', institution: '', initialBalance: '' };

/** Criar ou editar conta. "account" preenchido = edição. */
export default function AccountForm({ open, account, onClose, onSave }) {
  const [form, setForm] = useState(() =>
    account
      ? { name: account.name, type: account.type, institution: account.institution || '', initialBalance: moneyToInput(account.initialBalance) }
      : empty,
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((err) => ({ ...err, [field]: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const initialBalance = parseMoneyInput(form.initialBalance || '0');
    const next = {
      name: form.name.trim().length < 2 ? 'Dê um nome para a conta.' : '',
      // RN014: saldo inicial obrigatório
      initialBalance: initialBalance === null ? 'Valor inválido. Use, por exemplo, 1.250,00.' : '',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSaving(true);
    try {
      await onSave({ name: form.name.trim(), type: form.type, institution: form.institution.trim(), initialBalance });
    } catch (err) {
      const { message, fields } = parseApiError(err);
      setErrors({ ...fields, form: Object.keys(fields).length ? '' : message });
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={account ? 'Editar conta' : 'Nova conta'}
      description={account ? undefined : 'Informe o saldo que a conta tem hoje. Daqui pra frente, o MyFinance acompanha cada movimento.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="account-form" loading={saving}>
            {account ? 'Salvar' : 'Criar conta'}
          </Button>
        </>
      }
    >
      <form id="account-form" className={styles.form} onSubmit={submit} noValidate>
        {errors.form && <p className={styles.formError}>{errors.form}</p>}
        <AccountPreview form={form} />
        <TextField label="Nome" placeholder="Ex.: Nubank, Carteira" value={form.name} onChange={update('name')} error={errors.name} />
        <div className={styles.row}>
          <TextField as="select" label="Tipo" value={form.type} onChange={update('type')} error={errors.type}>
            {Object.entries(ACCOUNT_TYPES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </TextField>
          <TextField
            label="Banco ou instituição"
            placeholder="Ex.: Itaú"
            value={form.institution}
            onChange={update('institution')}
            error={errors.institution}
            list="bank-suggestions"
            autoComplete="off"
            optional
          />
          <datalist id="bank-suggestions">
            {BANKS.map((bank) => (
              <option key={bank.name} value={bank.name} />
            ))}
          </datalist>
        </div>
        <TextField
          label="Saldo inicial"
          prefix="R$"
          inputMode="decimal"
          placeholder="0,00"
          value={form.initialBalance}
          onChange={update('initialBalance')}
          error={errors.initialBalance}
          hint="Pode ser negativo, se a conta estiver no cheque especial."
        />
      </form>
    </Modal>
  );
}

/** Como a conta vai aparecer: o quadrado ganha a cor do banco assim que o nome é reconhecido. */
function AccountPreview({ form }) {
  const bank = findBank(form.institution, form.name);
  const Icon = TYPE_ICONS[form.type] || TYPE_ICONS.other;
  const style = bank ? { '--banco': bank.color, '--sobre-banco': readableOn(bank.color) } : undefined;

  return (
    <div className={`${styles.preview} ${bank ? styles.cardBank : ''}`} style={style} aria-live="polite">
      <span className={styles.typeIc}>
        <Icon size={19} strokeWidth={1.6} />
      </span>
      <div className={styles.previewText}>
        <strong>{form.name.trim() || 'Nome da conta'}</strong>
        <span>{bank ? `Cor do ${bank.name}` : 'Digite o banco para usar a cor dele'}</span>
      </div>
    </div>
  );
}
