import { useCallback, useState } from 'react';
import { CalendarClock, Pause, Pencil, Play, Plus, Repeat, Square } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import CategoryIcon from '../../components/CategoryIcon/CategoryIcon';
import StatusTag from '../../components/StatusTag/StatusTag';
import EmptyState from '../../components/EmptyState/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import Segmented from '../../components/Segmented/Segmented';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { recurrencesApi, FREQUENCIES } from '../../services/recurrences/recurrences';
import { accountsApi } from '../../services/accounts/accounts';
import { categoriesApi } from '../../services/categories/categories';
import { parseApiError } from '../../services/api/api';
import { formatDay, formatMoney } from '../../utils/format/format';
import RecurrenceForm from './RecurrenceForm';
import styles from './Recurrences.module.css';

const load = async () => {
  const [recurrences, accounts, categories] = await Promise.all([
    recurrencesApi.list({ status: 'all' }),
    accountsApi.list({ status: 'active' }),
    categoriesApi.list({ type: 'expense', status: 'active' }),
  ]);
  return { ...recurrences, accounts: accounts.items, categories };
};

// Datas de outro ano levam o ano junto (ex.: IPVA anual: "20 dez 27")
const thisYear = String(new Date().getFullYear());
const shortDate = (iso) => (iso.startsWith(thisYear) ? formatDay(iso) : `${formatDay(iso)} ${iso.slice(2, 4)}`);

const FILTERS = [
  { value: 'active', label: 'Ativas' },
  { value: 'paused', label: 'Pausadas' },
  { value: 'ended', label: 'Encerradas' },
];

export default function Recurrences() {
  const toast = useToast();
  const { data, loading, reload } = useResource(load, { items: [], summary: null, accounts: [], categories: [] });
  const [filter, setFilter] = useState('active');
  const [form, setForm] = useState(null); // 'new' | recorrência
  const [ending, setEnding] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = useCallback(
    async (payload) => {
      if (form === 'new') {
        await recurrencesApi.create(payload);
        toast.success('Recorrência criada. As próximas contas já aparecem em Lançamentos.');
      } else {
        const result = await recurrencesApi.update(form.id, payload);
        toast.success(result.updatedOccurrences ? `Recorrência atualizada, junto com ${result.updatedOccurrences} lançamento(s) pendente(s).` : 'Recorrência atualizada.');
      }
      setForm(null);
      reload();
    },
    [form, reload, toast],
  );

  const act = async (action, message) => {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      setEnding(null);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const visible = data.items.filter((r) => r.status === filter);
  const counts = Object.fromEntries(FILTERS.map((f) => [f.value, data.items.filter((r) => r.status === f.value).length]));

  return (
    <div className={styles.page}>
      <PageHeader
        title="Recorrências"
        subtitle="Contas que se repetem, lançadas sozinhas."
        actions={
          <Button icon={Plus} onClick={() => setForm('new')} disabled={!data.accounts.length}>
            Nova recorrência
          </Button>
        }
      />

      {!loading && data.items.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="Nenhuma conta recorrente"
          text="Aluguel, internet, academia, streaming: cadastre uma vez e o MyFinance lança cada mês como despesa pendente, sem duplicar."
          action={
            <Button icon={Plus} onClick={() => setForm('new')} disabled={!data.accounts.length}>
              Criar a primeira
            </Button>
          }
        />
      ) : (
        <>
          {data.summary && (
            <section className={styles.summary}>
              <div>
                <p className={styles.summaryLabel}>Custo mensal estimado</p>
                <Money value={data.summary.monthlyEstimate} size="lg" tone="light" />
              </div>
              <p>
                {data.summary.active} {data.summary.active === 1 ? 'recorrência ativa' : 'recorrências ativas'}. Semanais, trimestrais e anuais entram pela média de um mês.
              </p>
            </section>
          )}

          <Segmented
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((f) => ({ ...f, label: `${f.label}${counts[f.value] ? ` · ${counts[f.value]}` : ''}` }))}
          />

          {visible.length === 0 ? (
            <p className={styles.muted}>Nada por aqui.</p>
          ) : (
            <ul className={styles.list}>
              {visible.map((r, i) => (
                <li key={r.id} className={styles.item} style={{ '--i': i }}>
                  <CategoryIcon icon={r.category?.icon} color={r.category?.color} />
                  <div className={styles.info}>
                    <strong>{r.description}</strong>
                    <span>
                      {FREQUENCIES[r.frequency]}
                      {r.frequency !== 'weekly' && r.dueDay && ` · dia ${r.dueDay}`} · {r.category?.name} · {r.account?.name}
                    </span>
                    {r.upcoming.length > 0 && (
                      <span className={styles.next}>
                        <CalendarClock size={13} strokeWidth={1.8} aria-hidden="true" />
                        Próximas: {r.upcoming.map(shortDate).join(' · ')}
                      </span>
                    )}
                    {r.status === 'ended' && r.endDate && <span className={styles.next}>Encerrada em {formatDay(r.endDate)}</span>}
                  </div>
                  <div className={styles.side}>
                    <b className="num">{formatMoney(r.amount)}</b>
                    <small>{r.generated} lançada{r.generated === 1 ? '' : 's'}</small>
                  </div>
                  {r.status !== 'active' && <StatusTag status={r.status} />}
                  <div className={styles.actions}>
                    {r.status !== 'ended' && (
                      <button className={styles.icon} onClick={() => setForm(r)} aria-label="Editar" title="Editar">
                        <Pencil size={16} strokeWidth={1.7} />
                      </button>
                    )}
                    {r.status === 'active' && (
                      <button className={styles.icon} onClick={() => act(() => recurrencesApi.pause(r.id), 'Recorrência pausada. O histórico continua.')} aria-label="Pausar" title="Pausar">
                        <Pause size={16} strokeWidth={1.7} />
                      </button>
                    )}
                    {r.status === 'paused' && (
                      <button className={styles.icon} onClick={() => act(() => recurrencesApi.resume(r.id), 'Recorrência retomada.')} aria-label="Retomar" title="Retomar">
                        <Play size={16} strokeWidth={1.7} />
                      </button>
                    )}
                    {r.status !== 'ended' && (
                      <button className={`${styles.icon} ${styles.danger}`} onClick={() => setEnding(r)} aria-label="Encerrar" title="Encerrar">
                        <Square size={15} strokeWidth={1.7} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {form && (
        <RecurrenceForm
          recurrence={form === 'new' ? null : form}
          accounts={data.accounts}
          categories={data.categories}
          onClose={() => setForm(null)}
          onSave={save}
        />
      )}
      <ConfirmDialog
        open={Boolean(ending)}
        title="Encerrar recorrência?"
        message={ending ? `“${ending.description}” para de ser lançada. Os lançamentos que já existem continuam em Lançamentos.` : ''}
        confirmLabel="Encerrar"
        loading={busy}
        onClose={() => setEnding(null)}
        onConfirm={() => act(() => recurrencesApi.end(ending.id), 'Recorrência encerrada.')}
      />
    </div>
  );
}
