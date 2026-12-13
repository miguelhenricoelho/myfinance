import { useCallback, useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import CategoryIcon from '../../components/CategoryIcon/CategoryIcon';
import EmptyState from '../../components/EmptyState/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { budgetsApi } from '../../services/budgets/budgets';
import { categoriesApi } from '../../services/categories/categories';
import { parseApiError } from '../../services/api/api';
import { formatMoney, monthLabel } from '../../utils/format/format';
import BudgetForm from './BudgetForm';
import styles from './Budgets.module.css';

const loadAll = async () => {
  const [budgets, categories] = await Promise.all([budgetsApi.list(), categoriesApi.list({ type: 'expense', status: 'active' })]);
  return { budgets, categories };
};

const STATE_LABEL = { ok: 'Dentro do limite', alert: 'Atenção: passou de 80%', over: 'Limite estourado' };
const labelOf = (b) => monthLabel(new Date(b.year, b.month - 1, 1));

export default function Budgets() {
  const toast = useToast();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const { data, loading, reload } = useResource(loadAll, { budgets: [], categories: [] });
  const [form, setForm] = useState(null); // { mode: 'create' | 'edit', base, copiedFrom }
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);

  const m = month.getMonth() + 1;
  const y = month.getFullYear();
  const budget = data.budgets.find((b) => b.month === m && b.year === y);
  // Orçamento mais recente antes deste mês, para copiar os limites
  const previous = useMemo(
    () => data.budgets.find((b) => b.year * 12 + b.month < y * 12 + m),
    [data.budgets, m, y],
  );

  const shiftMonth = (delta) => setMonth((d) => new Date(d.getFullYear(), d.getMonth() + delta, 1));

  const save = useCallback(
    async (items) => {
      if (form.mode === 'edit') await budgetsApi.update(budget.id, { items });
      else await budgetsApi.create({ month: m, year: y, items });
      toast.success(form.mode === 'edit' ? 'Limites atualizados.' : 'Orçamento criado.');
      setForm(null);
      reload();
    },
    [form, budget, m, y, reload, toast],
  );

  const confirmRemove = async () => {
    setBusy(true);
    try {
      await budgetsApi.remove(budget.id);
      toast.success('Orçamento excluído.');
      setRemoving(false);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const openCreate = (copy) =>
    setForm({ mode: 'create', base: copy ? previous : null, copiedFrom: copy ? labelOf(previous).toLowerCase() : null });

  return (
    <div className={styles.page}>
      <PageHeader
        title="Orçamentos"
        subtitle="Limites de gasto por categoria, mês a mês."
        actions={
          <div className={styles.month} role="group" aria-label="Mês">
            <button onClick={() => shiftMonth(-1)} aria-label="Mês anterior">
              <ChevronLeft size={17} strokeWidth={1.8} />
            </button>
            <span aria-live="polite">{monthLabel(month)}</span>
            <button onClick={() => shiftMonth(1)} aria-label="Próximo mês">
              <ChevronRight size={17} strokeWidth={1.8} />
            </button>
          </div>
        }
      />

      {!loading && !budget && (
        <EmptyState
          icon={PiggyBank}
          title={`Sem orçamento para ${monthLabel(month).split(' ')[0].toLowerCase()}`}
          text="Defina limites por categoria. O MyFinance avisa quando você chegar a 80% e quando passar do limite. Só despesas pagas contam."
          action={
            <div className={styles.emptyActions}>
              {previous && (
                <Button icon={Copy} onClick={() => openCreate(true)}>
                  Copiar de {labelOf(previous).toLowerCase()}
                </Button>
              )}
              <Button variant={previous ? 'secondary' : 'primary'} icon={Plus} onClick={() => openCreate(false)}>
                Criar do zero
              </Button>
            </div>
          }
        />
      )}

      {budget && (
        <>
          <section className={`${styles.summary} ${styles[budget.totals.state]}`}>
            <div className={styles.summaryText}>
              <span className={styles.k}>Gasto no mês</span>
              <div className={styles.summaryValues}>
                <Money value={budget.totals.spent} size="lg" tone="light" />
                <span className="num">de {formatMoney(budget.totals.limit)}</span>
              </div>
              <p>
                {budget.totals.available >= 0
                  ? `Ainda dá para gastar ${formatMoney(budget.totals.available)}.`
                  : `Passou ${formatMoney(-budget.totals.available)} do total planejado.`}
                {budget.totals.alerts + budget.totals.over > 0 &&
                  ` ${budget.totals.over ? `${budget.totals.over} estourada${budget.totals.over > 1 ? 's' : ''}` : ''}${budget.totals.over && budget.totals.alerts ? ' e ' : ''}${budget.totals.alerts ? `${budget.totals.alerts} em alerta` : ''}.`}
              </p>
            </div>
            <div className={styles.summaryBar} aria-hidden="true">
              <i style={{ width: `${Math.min(budget.totals.percent, 100)}%` }} />
            </div>
            <div className={styles.summaryActions}>
              <Button variant="paper" size="sm" icon={Pencil} onClick={() => setForm({ mode: 'edit', base: budget })}>
                Editar limites
              </Button>
              <button className={styles.remove} onClick={() => setRemoving(true)} aria-label="Excluir orçamento">
                <Trash2 size={16} strokeWidth={1.7} />
              </button>
            </div>
          </section>

          <section className={styles.items}>
            {budget.items.map((item, i) => (
              <article key={item.id} className={`${styles.item} ${styles[item.state]}`} style={{ '--i': i }}>
                <div className={styles.itemTop}>
                  <CategoryIcon icon={item.icon} color={item.color} />
                  <div className={styles.itemName}>
                    <strong>{item.name}</strong>
                    <span>
                      {item.state !== 'ok' && <AlertTriangle size={13} strokeWidth={2} />}
                      {STATE_LABEL[item.state]}
                    </span>
                  </div>
                  <span className={`${styles.pct} num`}>{item.percent.toString().replace('.', ',')}%</span>
                </div>
                <div className={styles.bar} aria-hidden="true">
                  <i style={{ width: `${Math.min(item.percent, 100)}%` }} />
                  <span className={styles.mark} title="80%" />
                </div>
                <div className={styles.itemFoot}>
                  <span className="num">
                    {formatMoney(item.spent)} de {formatMoney(item.limit)}
                  </span>
                  <b className="num">{item.available >= 0 ? `Resta ${formatMoney(item.available)}` : `${formatMoney(-item.available)} acima`}</b>
                </div>
              </article>
            ))}
          </section>
        </>
      )}

      {data.budgets.length > 1 && (
        <section className={styles.history}>
          <h2>Histórico</h2>
          <ul>
            {data.budgets.map((b) => (
              <li key={b.id} className={b.id === budget?.id ? styles.current : ''}>
                <button onClick={() => setMonth(new Date(b.year, b.month - 1, 1))}>
                  <span className={styles.hMonth}>{labelOf(b)}</span>
                  <span className={styles.hBar}>
                    <i className={styles[b.totals.state]} style={{ width: `${Math.min(b.totals.percent, 100)}%` }} />
                  </span>
                  <span className={`${styles.hValues} num`}>
                    {formatMoney(b.totals.spent)} / {formatMoney(b.totals.limit)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {form && (
        <BudgetForm
          title={form.mode === 'edit' ? `Limites de ${labelOf(budget).toLowerCase()}` : `Orçamento de ${monthLabel(month).toLowerCase()}`}
          categories={data.categories}
          base={form.base}
          copiedFrom={form.copiedFrom}
          onClose={() => setForm(null)}
          onSave={save}
        />
      )}

      <ConfirmDialog
        open={removing}
        title="Excluir orçamento?"
        message={`Os limites de ${monthLabel(month).toLowerCase()} serão apagados. Seus lançamentos não mudam.`}
        confirmLabel="Excluir"
        loading={busy}
        onConfirm={confirmRemove}
        onClose={() => setRemoving(false)}
      />
    </div>
  );
}
