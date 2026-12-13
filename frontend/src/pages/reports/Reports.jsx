import { useCallback, useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Segmented from '../../components/Segmented/Segmented';
import TextField from '../../components/TextField/TextField';
import ChartCard from '../../components/ChartCard/ChartCard';
import CategoryBars from '../../components/charts/CategoryBars';
import CashFlowChart from '../../components/charts/CashFlowChart';
import StatusTag from '../../components/StatusTag/StatusTag';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { reportsApi } from '../../services/reports/reports';
import { accountsApi } from '../../services/accounts/accounts';
import { categoriesApi } from '../../services/categories/categories';
import { parseApiError } from '../../services/api/api';
import { formatDate, formatMoney } from '../../utils/format/format';
import PeriodBars from './PeriodBars';
import { PERIODS, rangeOf } from './periods';
import styles from './Reports.module.css';

const REPORTS = [
  { value: 'income', label: 'Receitas', tone: 'receita' },
  { value: 'expenses', label: 'Despesas', tone: 'despesa' },
  { value: 'cash-flow', label: 'Fluxo de caixa' },
];

const loadLookups = async () => {
  const [accounts, categories] = await Promise.all([accountsApi.list({ status: 'all' }), categoriesApi.list({ status: 'all' })]);
  return { accounts: accounts.items, categories };
};

const money = (v) => formatMoney(v).replace('R$ ', '');

export default function Reports() {
  const toast = useToast();
  const [report, setReport] = useState('expenses');
  const [period, setPeriod] = useState('month');
  const [range, setRange] = useState(() => rangeOf('month'));
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [downloading, setDownloading] = useState(false);

  const { data: lookups } = useResource(loadLookups, { accounts: [], categories: [] });

  const isCashFlow = report === 'cash-flow';
  const filters = useMemo(
    () => ({ ...range, accountId, categoryId: isCashFlow ? '' : categoryId }),
    [range, accountId, categoryId, isCashFlow],
  );

  const loader = useCallback(() => reportsApi.get(report, filters), [report, filters]);
  const { data, loading, error } = useResource(loader, null);
  // Evita mostrar os dados de um relatório com o layout de outro enquanto carrega
  const ready = data && (isCashFlow ? 'openingBalance' in data : data.type === (report === 'income' ? 'income' : 'expense'));

  const changeReport = (value) => {
    setReport(value);
    setCategoryId('');
  };

  const changePeriod = (value) => {
    setPeriod(value);
    if (value !== 'custom') setRange(rangeOf(value));
  };

  const categoryOptions = lookups.categories.filter((c) => c.type === (report === 'income' ? 'income' : 'expense'));

  const download = async () => {
    setDownloading(true);
    try {
      await reportsApi.downloadCsv(report, filters);
      toast.success('Arquivo CSV baixado.');
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setDownloading(false);
    }
  };

  const reportLabel = REPORTS.find((r) => r.value === report).label;
  const periodText = `${formatDate(range.from)} a ${formatDate(range.to)}`;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Relatórios"
        subtitle="Analise o que entrou, o que saiu e o que ainda vai acontecer."
        actions={
          <>
            <Button variant="ghost" icon={Printer} onClick={() => window.print()}>
              Imprimir ou PDF
            </Button>
            <Button variant="secondary" icon={Download} loading={downloading} onClick={download}>
              Exportar CSV
            </Button>
          </>
        }
      />

      {/* Cabeçalho que só aparece na impressão */}
      <div className={styles.printHead}>
        <strong>MyFinance · {reportLabel}</strong>
        <span>{periodText}</span>
      </div>

      <section className={styles.toolbar}>
        <Segmented label="Relatório" value={report} onChange={changeReport} options={REPORTS} />

        <div className={styles.filters}>
          <TextField as="select" aria-label="Período" value={period} onChange={(e) => changePeriod(e.target.value)}>
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </TextField>
          {period === 'custom' && (
            <>
              <TextField type="date" aria-label="De" value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
              <TextField type="date" aria-label="Até" value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
            </>
          )}
          <TextField as="select" aria-label="Conta" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">Todas as contas</option>
            {lookups.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {a.status === 'inactive' ? ' (desativada)' : ''}
              </option>
            ))}
          </TextField>
          {!isCashFlow && (
            <TextField as="select" aria-label="Categoria" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Todas as categorias</option>
              {categoryOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </TextField>
          )}
        </div>
      </section>

      {error && <p className={styles.formError}>{error}</p>}

      <div className={`${styles.content} ${loading ? styles.loading : ''}`}>
        {ready && !isCashFlow && <TransactionsReport data={data} isIncome={report === 'income'} />}
        {ready && isCashFlow && <CashFlowReport data={data} />}
      </div>
    </div>
  );
}

/* ---------- Receitas / Despesas ---------- */

function TransactionsReport({ data, isIncome }) {
  const { totals, byCategory, byPeriod, top, items } = data;
  const realizedLabel = isIncome ? 'Recebido' : 'Pago';
  const pendingLabel = isIncome ? 'A receber' : 'A pagar';

  return (
    <>
      <section className={styles.cells}>
        <div>
          <span>{realizedLabel}</span>
          <b className={`${isIncome ? styles.pos : styles.neg} num`}>{formatMoney(totals.realized)}</b>
        </div>
        <div>
          <span>{pendingLabel}</span>
          <b className="num">{formatMoney(totals.pending)}</b>
        </div>
        <div>
          <span>Total previsto</span>
          <b className="num">{formatMoney(totals.total)}</b>
        </div>
        <div>
          <span>Lançamentos</span>
          <b className="num">
            {totals.count}
            {totals.canceled > 0 && <small> + {totals.canceled} cancelado{totals.canceled > 1 ? 's' : ''}</small>}
          </b>
        </div>
      </section>

      <section className={styles.row}>
        <ChartCard
          title={isIncome ? 'Receitas por período' : 'Despesas por período'}
          subtitle={data.period.bucket === 'month' ? 'Por mês' : 'Por dia'}
          legend={[
            { label: realizedLabel, color: isIncome ? 'var(--receita)' : 'var(--despesa)' },
            { label: pendingLabel, color: 'var(--ambar)' },
          ]}
          empty={!byPeriod.length}
        >
          <PeriodBars data={byPeriod} tone={isIncome ? 'receita' : 'despesa'} names={{ realized: realizedLabel, pending: pendingLabel }} />
        </ChartCard>

        <ChartCard title="Por categoria" subtitle="Realizado + previsto" empty={!byCategory.length}>
          <CategoryBars items={byCategory} max={7} />
        </ChartCard>
      </section>

      {top.length > 0 && (
        <section className={styles.top}>
          <h2>{isIncome ? 'Maiores receitas' : 'Maiores despesas'}</h2>
          <ol>
            {top.map((t, i) => (
              <li key={t.id}>
                <span className={`${styles.rank} num`}>{i + 1}</span>
                <span className={styles.topDesc}>
                  {t.description}
                  <small>
                    {t.category} · {formatDate(t.competenceDate)}
                  </small>
                </span>
                <b className="num">{money(t.amount)}</b>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className={styles.table}>
        <h2>Lançamentos do período</h2>
        {items.length === 0 ? (
          <p className={styles.tableEmpty}>Nenhum lançamento com esses filtros.</p>
        ) : (
          <div className={styles.scroll}>
            <table>
              <thead>
                <tr>
                  <th>Competência</th>
                  <th>Descrição</th>
                  <th>Categoria</th>
                  <th>Conta</th>
                  <th>Status</th>
                  <th className={styles.right}>Valor</th>
                </tr>
              </thead>
              <tbody>
                {items.map((t) => (
                  <tr key={t.id} className={t.status === 'canceled' ? styles.canceled : ''}>
                    <td className="num">{formatDate(t.competenceDate)}</td>
                    <td>{t.description}</td>
                    <td>{t.category}</td>
                    <td>{t.account}</td>
                    <td>
                      <StatusTag status={t.displayStatus} />
                    </td>
                    <td className={`${styles.right} ${styles.mono} num`}>{money(t.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

/* ---------- Fluxo de caixa ---------- */

function CashFlowReport({ data }) {
  return (
    <>
      <section className={styles.cells}>
        <div>
          <span>Saldo inicial</span>
          <b className="num">{formatMoney(data.openingBalance)}</b>
        </div>
        <div>
          <span>Entradas</span>
          <b className={`${styles.pos} num`}>{formatMoney(data.inflows)}</b>
        </div>
        <div>
          <span>Saídas</span>
          <b className={`${styles.neg} num`}>{formatMoney(data.outflows)}</b>
        </div>
        <div className={styles.highlight}>
          <span>Saldo final</span>
          <b className="num">{formatMoney(data.closingBalance)}</b>
        </div>
      </section>

      <ChartCard
        title="Entradas, saídas e saldo"
        subtitle="Só o que de fato se moveu nas contas. Transferências não contam como receita nem despesa."
        legend={[
          { label: 'Entradas', color: 'var(--receita)' },
          { label: 'Saídas', color: 'var(--despesa)' },
          { label: 'Saldo', color: 'var(--cedula-2)' },
        ]}
        empty={!data.series.length}
        emptyText="Nenhuma entrada ou saída no período."
      >
        <CashFlowChart data={data.series} />
      </ChartCard>

      <section className={styles.table}>
        <h2>Movimentações</h2>
        {data.items.length === 0 ? (
          <p className={styles.tableEmpty}>Nenhuma movimentação no período.</p>
        ) : (
          <div className={styles.scroll}>
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Descrição</th>
                  <th>Conta</th>
                  <th className={styles.right}>Valor</th>
                  <th className={styles.right}>Saldo</th>
                </tr>
              </thead>
              <tbody>
                <tr className={styles.opening}>
                  <td />
                  <td>Saldo inicial do período</td>
                  <td />
                  <td />
                  <td className={`${styles.right} ${styles.mono} num`}>{money(data.openingBalance)}</td>
                </tr>
                {data.items.map((m) => (
                  <tr key={m.id}>
                    <td className="num">{formatDate(m.date)}</td>
                    <td>
                      {m.description}
                      {m.category && <small className={styles.muted}> · {m.category}</small>}
                    </td>
                    <td>{m.account}</td>
                    <td className={`${styles.right} ${styles.mono} ${m.type === 'in' ? styles.pos : ''} num`}>
                      {m.type === 'in' ? '+' : '−'} {money(m.amount)}
                    </td>
                    <td className={`${styles.right} ${styles.mono} num`}>{money(m.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
