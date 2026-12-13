import { useState } from 'react';
import { Check } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import TextField from '../../components/TextField/TextField';
import Button from '../../components/Button/Button';
import Segmented from '../../components/Segmented/Segmented';
import CategoryIcon from '../../components/CategoryIcon/CategoryIcon';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../../components/CategoryIcon/categoryIcons';
import { parseApiError } from '../../services/api/api';
import styles from './Categories.module.css';

export default function CategoryForm({ category, defaultType, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    name: category?.name || '',
    type: category?.type || defaultType,
    color: category?.color || CATEGORY_COLORS[0],
    icon: category?.icon || 'tag',
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: '', form: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      setErrors({ name: 'Dê um nome para a categoria.' });
      return;
    }
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), color: form.color, icon: form.icon };
      // O tipo só é escolhido na criação (RN018)
      await onSave(category ? payload : { ...payload, type: form.type });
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
      title={category ? 'Editar categoria' : 'Nova categoria'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="category-form" loading={saving}>
            {category ? 'Salvar' : 'Criar categoria'}
          </Button>
        </>
      }
    >
      <form id="category-form" className={styles.form} onSubmit={submit} noValidate>
        {errors.form && <p className={styles.formError}>{errors.form}</p>}

        <div className={styles.preview}>
          <CategoryIcon icon={form.icon} color={form.color} size="lg" />
          <div>
            <strong>{form.name.trim() || 'Nome da categoria'}</strong>
            <span>{form.type === 'income' ? 'Receita' : 'Despesa'}</span>
          </div>
        </div>

        {!category && (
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

        <TextField label="Nome" placeholder="Ex.: Pets, Academia" value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />

        <fieldset className={styles.fieldset}>
          <legend>Cor</legend>
          <div className={styles.colors}>
            {CATEGORY_COLORS.map((color) => (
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

        <fieldset className={styles.fieldset}>
          <legend>Ícone</legend>
          <div className={styles.icons}>
            {Object.keys(CATEGORY_ICONS).map((name) => (
              <button
                key={name}
                type="button"
                className={`${styles.iconBtn} ${form.icon === name ? styles.iconOn : ''}`}
                onClick={() => set('icon', name)}
                aria-label={`Ícone ${name}`}
                aria-pressed={form.icon === name}
              >
                <CategoryIcon icon={name} color={form.icon === name ? form.color : '#8E887C'} size="sm" />
              </button>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
