import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, Ban, Check, ChevronLeft, ChevronRight, CreditCard, Pencil, Plus, Repeat, Search, Trash2, Wallet } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Segmented from '../../components/Segmented/Segmented';
import TextField from '../../components/TextField/TextField';
import CategoryIcon from '../../components/CategoryIcon/CategoryIcon';
import StatusTag from '../../components/StatusTag/StatusTag';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import EmptyState from '../../components/EmptyState/EmptyState';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { transactionsApi } from '../../services/transactions/transactions';
import { accountsApi } from '../../services/accounts/accounts';
import { categoriesApi } from '../../services/categories/categories';
import { parseApiError } from '../../services/api/api';
import { formatDay, formatMoney, monthBounds, monthLabel } from '../../utils/format/format';
import TransactionForm from './TransactionForm';
import SettleDialog from './SettleDialog';
import styles from './Transactions.module.css';

const PAGE_SIZE = 15;

const loadLookups = async () => {
  const [accounts, categories] = await Promise.all([accountsApi.list({ status: 'active' }), categoriesApi.list({ status: 'all' })]);
  return { accounts: accounts.items, categories };
};

const emptyList = { items: [], total: 0, totalPages: 1, summary: null };

export default function Transactions() {
  const toast = useToast();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [filters, setFilters] = useState({ type: '', status: '', accountId: '', categoryId: '' });
  // A busca rápida (Ctrl + K) abre a tela já filtrada pelo texto
  const location = useLocation();
  const [search, setSearch] = useState(() => location.state?.q || '');
  const [q, setQ] = useState(() => location.state?.q || '');
  const [page, setPage] = useState(1);

  const [form, setForm] = useState(null); // { type } para criar | { transaction } para editar
  const [settling, setSettling] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  // Espera a pessoa parar de digitar antes de buscar
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: lookups } = useResource(loadLookups, { accounts: [], categories: [] });

  // RN076: todos os filtros funcionam juntos
  const loader = useCallback(
    () => transactionsApi.list({ ...monthBounds(month), ...filters, q, page, limit: PAGE_SIZE, sort: 'competence_date', order: 'desc' }),
    [month, filters, q, page],
  );
  const { data, loading, error, reload } = useResource(loader, emptyList);

  const setFilter = (field) => (value) => {
    setFilters((f) => ({ ...f, [field]: value, ...(field === 'type' && { categoryId: '' }) }));
    setPage(1);
  };

  const shiftMonth = (delta) => {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
    setPage(1);
  };

  const categoryOptions = useMemo(
    () => lookups.categories.filter((c) => !filters.type || c.type === filters.type),
    [lookups.categories, filters.type],
  );

  const hasFilters = Object.values(filters).some(Boolean) || q;
  const noAccounts = !loading && lookups.accounts.length === 0;

  /* ---------- Ações ---------- */

  const save = async (payload) => {
    if (form.transaction) {
      await transactionsApi.update(form.transaction.id, payload);
      toast.success('Lançamento atualizado.');
    } else {
      await transactionsApi.create(payload);
      toast.success(payload.type === 'income' ? 'Receita lançada.' : 'Despesa lançada.');
    }
    setForm(null);
    reload();
  };

  const settle = async (body) => {
    const t = settling;
    if (t.type === 'income') await transactionsApi.receive(t.id, body);
    else await transactionsApi.pay(t.id, body);
    toast.success(t.type === 'income' ? 'Recebimento registrado. O saldo foi atualizado.' : 'Pagamento registrado. O saldo foi atualizado.');
    setSettling(null);
    reload();
  };

  const confirmRemove = async () => {
    setBusy(true);
    try {
      const { transaction, mode } = removing;
      if (mode === 'cancel') {
        await transactionsApi.cancel(transaction.id);
        toast.success(transaction.status === 'pending' ? 'Lançamento cancelado.' : 'Lançamento cancelado e estornado.');
      } else {
        const result = await transactionsApi.remove(transaction.id);
        toast.success(result.message);
      }
      setRemoving(null);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  /* ---------- Render ---------- */

  const summary = data.summary;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Lançamentos"
        subtitle="Tudo o que entra e sai, mês a mês."
        actions={
          <>
            <Button variant="secondary" icon={ArrowDownLeft} onClick={() => setForm({ type: 'income' })} disabled={noAccounts}>
              Nova receita
            </Button>
            <Button icon={Plus} onClick={() => setForm({ type: 'expense' })} disabled={noAccounts}>
              Nova despesa
            </Button>
          </>
        }
      />

      {noAccounts ? (
        <EmptyState
          icon={Wallet}
          title="Primeiro, uma conta"
          text="Todo lançamento sai de uma conta ou entra nela. Cadastre sua primeira conta para começar."
          action={<Button to="/app/contas">Ir para Contas</Button>}
        />
      ) : (
        <>
          <section className={styles.toolbar}>
            <div className={styles.month} role="group" aria-label="Mês">
              <button onClick={() => shiftMonth(-1)} aria-label="Mês anterior">
                <ChevronLeft size={17} strokeWidth={1.8} />
              </button>
              <span aria-live="polite">{monthLabel(month)}</span>
              <button onClick={() => shiftMonth(1)} aria-label="Próximo mês">
                <ChevronRight size={17} strokeWidth={1.8} />
              </button>
            </div>

            <Segmented
              label="Tipo"
              value={filters.type}
              onChange={setFilter('type')}
              options={[
                { value: '', label: 'Todos' },
                { value: 'income', label: 'Receitas', tone: 'receita' },
                { value: 'expense', label: 'Despesas', tone: 'despesa' },
              ]}
            />

            <div className={styles.filters}>
              <TextField as="select" aria-label="Status" value={filters.status} onChange={(e) => setFilter('status')(e.target.value)}>
                <option value="">Todos os status</option>
                <option value="pending">Pendentes</option>
                <option value="overdue">Vencidas</option>
                <option value="settled">Pagas e recebidas</option>
                <option value="canceled">Canceladas</option>
              </TextField>
              <TextField as="select" aria-label="Conta" value={filters.accountId} onChange={(e) => setFilter('accountId')(e.target.value)}>
                <option value="">Todas as contas</option>
                {lookups.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </TextField>
              <TextField as="select" aria-label="Categoria" value={filters.categoryId} onChange={(e) => setFilter('categoryId')(e.target.value)}>
                <option value="">Todas as categorias</option>
                {categoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </TextField>
              <label className={styles.search}>
                <Search size={17} strokeWidth={1.8} aria-hidden="true" />
                <input type="search" placeholder="Buscar descrição" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar" />
              </label>
            </div>
          </section>

          {summary && (
            <section className={styles.summary}>
              <div>
                <span>Recebido</span>
                <b className={`${styles.pos} num`}>{formatMoney(summary.income.realized)}</b>
              </div>
              <div>
                <span>A receber</span>
                <b className="num">{formatMoney(summary.income.pending)}</b>
              </div>
              <div>
                <span>Pago</span>
                <b className={`${styles.neg} num`}>{formatMoney(summary.expense.realized)}</b>
              </div>
              <div>
                <span>A pagar</span>
                <b className="num">{formatMoney(summary.expense.pending)}</b>
              </div>
              <div className={styles.result}>
                <span>Resultado</span>
                <b className={`${summary.result >= 0 ? styles.pos : styles.neg} num`}>{formatMoney(summary.result, { sign: true })}</b>
              </div>
            </section>
          )}

          {error && <p className={styles.formError}>{error}</p>}

          <section className={`${styles.list} ${loading ? styles.loading : ''}`}>
            {!loading && data.items.length === 0 ? (
              <div className={styles.listEmpty}>
                <h3>{hasFilters ? 'Nada com esses filtros' : `Nenhum lançamento em ${monthLabel(month).split(' ')[0].toLowerCase()}`}</h3>
                <p>{hasFilters ? 'Tente outro filtro ou limpe a busca.' : 'Lance uma receita ou despesa para começar.'}</p>
              </div>
            ) : (
              <ul>
                {data.items.map((t, i) => {
                  const isIncome = t.type === 'income';
                  const canceled = t.status === 'canceled';
                  return (
                    <li key={t.id} className={canceled ? styles.canceled : ''} style={{ '--i': i }}>
                      <span className={`${styles.date} num`}>{formatDay(t.competenceDate)}</span>
                      <CategoryIcon icon={t.category?.icon} color={t.category?.color} />
                      <div className={styles.desc}>
                        <strong>{t.description}</strong>
                        <span>
                          {t.recurrenceId && <Repeat size={12} strokeWidth={2} className={styles.inlineIcon} aria-label="Recorrente" />}
                          {t.category?.name} · {t.creditCard ? `Cartão ${t.creditCard.name}` : t.account?.name}
                          {t.dueDate && t.status === 'pending' && ` · vence ${formatDay(t.dueDate)}`}
                        </span>
                      </div>
                      <StatusTag status={t.displayStatus} />
                      <b className={`${styles.amount} ${isIncome ? styles.pos : ''} num`}>
                        {isIncome ? '+' : '−'} {formatMoney(t.amount).replace('R$ ', '')}
                      </b>
                      <div className={styles.rowActions}>
                        {t.creditCard && !canceled && (
                          // Parcela de cartão: é paga junto com a fatura
                          <Link to={`/app/cartoes/${t.creditCard.id}`} className={styles.invoiceLink} title="Pagar pela fatura do cartão">
                            <CreditCard size={15} strokeWidth={1.8} />
                            Fatura
                          </Link>
                        )}
                        {t.status === 'pending' && !t.creditCard && (
                          <button className={styles.settleBtn} onClick={() => setSettling(t)}>
                            <Check size={15} strokeWidth={2.2} />
                            {isIncome ? 'Receber' : 'Pagar'}
                          </button>
                        )}
                        {!canceled && !t.creditCard && (
                          <>
                            <button className={styles.icon} onClick={() => setForm({ transaction: t })} aria-label="Editar" title="Editar">
                              <Pencil size={16} strokeWidth={1.7} />
                            </button>
                            <button
                              className={`${styles.icon} ${styles.danger}`}
                              onClick={() => setRemoving({ transaction: t, mode: t.status === 'pending' ? 'delete' : 'cancel' })}
                              aria-label={t.status === 'pending' ? 'Excluir' : 'Cancelar'}
                              title={t.status === 'pending' ? 'Excluir' : 'Cancelar e estornar'}
                            >
                              {t.status === 'pending' ? <Trash2 size={16} strokeWidth={1.7} /> : <Ban size={16} strokeWidth={1.7} />}
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {data.totalPages > 1 && (
            <nav className={styles.pager} aria-label="Páginas">
              <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                Anterior
              </Button>
              <span className="num">
                {page} de {data.totalPages}
              </span>
              <Button variant="secondary" size="sm" iconRight={ChevronRight} disabled={page === data.totalPages} onClick={() => setPage((p) => p + 1)}>
                Próxima
              </Button>
            </nav>
          )}

          <p className={styles.legend}>
            <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" /> Lançamentos pendentes não mexem no saldo. O saldo das{' '}
            <Link to="/app/contas">contas</Link> muda quando você marca como pago ou recebido.
          </p>
        </>
      )}

      {form && (
        <TransactionForm
          transaction={form.transaction}
          initialType={form.type}
          accounts={lookups.accounts}
          categories={lookups.categories}
          onClose={() => setForm(null)}
          onSave={save}
        />
      )}

      {settling && <SettleDialog transaction={settling} accounts={lookups.accounts} onClose={() => setSettling(null)} onConfirm={settle} />}

      <ConfirmDialog
        open={Boolean(removing)}
        title={removing?.mode === 'cancel' ? 'Cancelar lançamento?' : 'Excluir lançamento?'}
        message={
          removing?.mode === 'cancel'
            ? `"${removing?.transaction.description}" já mexeu no saldo. Ao cancelar, o valor é estornado para a conta e o lançamento fica no histórico como cancelado.`
            : `"${removing?.transaction.description}" ainda está pendente e será excluído de vez.`
        }
        confirmLabel={removing?.mode === 'cancel' ? 'Cancelar e estornar' : 'Excluir'}
        loading={busy}
        onConfirm={confirmRemove}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
