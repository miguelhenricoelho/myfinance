import { useCallback, useState } from 'react';
import { ListTree, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Segmented from '../../components/Segmented/Segmented';
import CategoryIcon from '../../components/CategoryIcon/CategoryIcon';
import StatusTag from '../../components/StatusTag/StatusTag';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import EmptyState from '../../components/EmptyState/EmptyState';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { categoriesApi } from '../../services/categories/categories';
import { parseApiError } from '../../services/api/api';
import CategoryForm from './CategoryForm';
import styles from './Categories.module.css';

const loadCategories = () => categoriesApi.list({ status: 'all' });

const usageLabel = (n) => (n === 0 ? 'Sem lançamentos' : n === 1 ? '1 lançamento' : `${n} lançamentos`);

export default function Categories() {
  const toast = useToast();
  const { data: all, loading, error, reload } = useResource(loadCategories, []);
  const [type, setType] = useState('expense');
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const ofType = all.filter((c) => c.type === type);
  const mine = ofType.filter((c) => !c.isDefault && c.status === 'active');
  const defaults = ofType.filter((c) => c.isDefault);
  const inactive = ofType.filter((c) => c.status === 'inactive');

  const save = useCallback(
    async (payload) => {
      if (editing === 'new') await categoriesApi.create(payload);
      else await categoriesApi.update(editing.id, payload);
      toast.success(editing === 'new' ? 'Categoria criada.' : 'Categoria atualizada.');
      if (editing === 'new' && payload.type) setType(payload.type);
      setEditing(null);
      reload();
    },
    [editing, reload, toast],
  );

  const confirmRemove = async () => {
    setBusy(true);
    try {
      const result = await categoriesApi.remove(removing.id);
      toast.success(result.message);
      setRemoving(null);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const reactivate = async (category) => {
    try {
      await categoriesApi.update(category.id, { status: 'active' });
      toast.success(`${category.name} voltou a ficar ativa.`);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const row = (category, i) => (
    <li key={category.id} className={category.status === 'inactive' ? styles.off : ''} style={{ '--i': i }}>
      <CategoryIcon icon={category.icon} color={category.color} />
      <div className={styles.info}>
        <strong>{category.name}</strong>
        <span>{usageLabel(category.usage)}</span>
      </div>
      {category.isDefault ? (
        <StatusTag status="default" />
      ) : category.status === 'inactive' ? (
        <button className={styles.action} onClick={() => reactivate(category)}>
          <Power size={15} strokeWidth={1.7} /> Reativar
        </button>
      ) : (
        <div className={styles.actions}>
          <button className={styles.iconAction} onClick={() => setEditing(category)} aria-label={`Editar ${category.name}`}>
            <Pencil size={16} strokeWidth={1.7} />
          </button>
          <button className={`${styles.iconAction} ${styles.danger}`} onClick={() => setRemoving(category)} aria-label={`Excluir ${category.name}`}>
            <Trash2 size={16} strokeWidth={1.7} />
          </button>
        </div>
      )}
    </li>
  );

  return (
    <div className={styles.page}>
      <PageHeader
        title="Categorias"
        subtitle="Como suas receitas e despesas são organizadas."
        actions={
          <Button icon={Plus} onClick={() => setEditing('new')}>
            Nova categoria
          </Button>
        }
      />

      <Segmented
        label="Tipo de categoria"
        value={type}
        onChange={setType}
        options={[
          { value: 'expense', label: 'Despesas', tone: 'despesa' },
          { value: 'income', label: 'Receitas', tone: 'receita' },
        ]}
      />

      {error && <p className={styles.formError}>{error}</p>}

      {!loading && (
        <div className={styles.columns}>
          <section className={styles.block}>
            <header>
              <h2>Suas categorias</h2>
              <span className="num">{mine.length}</span>
            </header>
            {mine.length ? (
              <ul className={styles.list}>{mine.map(row)}</ul>
            ) : (
              <EmptyState
                icon={ListTree}
                title="Nenhuma ainda"
                text={`Crie categorias de ${type === 'income' ? 'receita' : 'despesa'} só suas, como "Pets" ou "Academia".`}
                action={
                  <Button variant="secondary" icon={Plus} onClick={() => setEditing('new')}>
                    Criar categoria
                  </Button>
                }
              />
            )}

            {inactive.length > 0 && (
              <>
                <h3 className={styles.subTitle}>Desativadas</h3>
                <ul className={styles.list}>{inactive.map(row)}</ul>
              </>
            )}
          </section>

          <section className={styles.block}>
            <header>
              <h2>Padrão do MyFinance</h2>
              <span className="num">{defaults.length}</span>
            </header>
            <ul className={styles.list}>{defaults.map(row)}</ul>
          </section>
        </div>
      )}

      {editing && (
        <CategoryForm category={editing === 'new' ? null : editing} defaultType={type} onClose={() => setEditing(null)} onSave={save} />
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        title={removing?.usage ? 'Desativar categoria?' : 'Excluir categoria?'}
        message={
          removing?.usage
            ? `${removing?.name} já foi usada em ${usageLabel(removing?.usage).toLowerCase()}. Ela será desativada: os lançamentos antigos continuam com ela, mas não dá para usar em novos.`
            : `${removing?.name} será excluída de vez.`
        }
        confirmLabel={removing?.usage ? 'Desativar' : 'Excluir'}
        loading={busy}
        onConfirm={confirmRemove}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
