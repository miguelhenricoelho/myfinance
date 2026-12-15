import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownLeft, ArrowRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import ChartCard from '../../components/ChartCard/ChartCard';
import StatusTag from '../../components/StatusTag/StatusTag';
import IncomeExpenseChart from '../../components/charts/IncomeExpenseChart';
import BalanceChart from '../../components/charts/BalanceChart';
import ExpenseTrendChart from '../../components/charts/ExpenseTrendChart';
import CategoryBars from '../../components/charts/CategoryBars';
import { useAuth } from '../../contexts/auth/useAuth';
import { useResource } from '../../hooks/useResource/useResource';
import { dashboardApi } from '../../services/dashboard/dashboard';
import { accountsApi } from '../../services/accounts/accounts';
import { formatDay, formatMoney, monthLabel } from '../../utils/format/format';
import styles from './Dashboard.module.css';

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 5) return 'Boa noite';
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
};

// Progresso dos primeiros passos (não depende do mês)
const loadSteps = async () => {
  const [accounts, onboarding] = await Promise.all([accountsApi.list({ status: 'active' }), dashboardApi.onboarding()]);
  return { accounts: accounts.items, done: onboarding.steps };
};

const STEPS = [
  { key: 'account', title: 'Cadastrar suas contas', text: 'Conta corrente, poupança, carteira: cada uma com o saldo de hoje.', to: '/app/contas' },
  { key: 'transaction', title: 'Registrar receitas e despesas', text: 'Com categoria, conta e vencimento.', to: '/app/lancamentos' },
  { key: 'settled', title: 'Pagar ou receber um lançamento', text: 'É nesse momento que o saldo da conta muda.', to: '/app/lancamentos' },
  { key: 'budget', title: 'Definir um orçamento', text: 'Um limite por categoria. O MyFinance avisa aos 80%.', to: '/app/orcamentos' },
  { key: 'goal', title: 'Criar uma meta', text: 'Viagem, reserva, notebook: acompanhe quanto falta.', to: '/app/metas' },
];

const hideKey = (userId) => `myfinance:onboarding:hidden:${userId}`;
const wasHidden = (userId) => {
  try {
    return localStorage.getItem(hideKey(userId)) === '1';
  } catch {
    return false;
  }
};

const loadLists = async () => {
  const [recent, upcoming] = await Promise.all([dashboardApi.recent({ limit: 5 }), dashboardApi.upcoming({ limit: 5 })]);
  return { recent, upcoming };
};

const isEmptySeries = (rows, keys) => !rows?.length || rows.every((r) => keys.every((k) => !r[k]));

export default function Dashboard() {
  const { user, isNewUser } = useAuth();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  const { data: steps } = useResource(loadSteps, null);
  const { data: lists } = useResource(loadLists, { recent: [], upcoming: [] });

  // RN009: tudo o que depende do mês selecionado
  const loadMonth = useCallback(async () => {
    const params = { month: month.getMonth() + 1, year: month.getFullYear() };
    const [summary, comparison12, categories, evolution] = await Promise.all([
      dashboardApi.summary(params),
      dashboardApi.monthlyComparison({ ...params, months: 12 }),
      dashboardApi.expensesByCategory(params),
      dashboardApi.balanceEvolution({ ...params, months: 6 }),
    ]);
    return { summary, comparison12, comparison6: comparison12.slice(-6), categories, evolution };
  }, [month]);
  const { data, loading } = useResource(loadMonth, null);

  const shiftMonth = (delta) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  const firstName = user?.name?.split(' ')[0] ?? '';
  const summary = data?.summary;
  const accounts = steps?.accounts ?? [];

  const stepList = STEPS.map((step) => ({ ...step, done: Boolean(steps?.done?.[step.key]) }));
  const doneCount = stepList.filter((s) => s.done).length;
  const nextStep = stepList.find((s) => !s.done);
  const [stepsHidden, setStepsHidden] = useState(() => wasHidden(user?.id));
  const showSteps = steps && !stepsHidden && doneCount < STEPS.length;

  const hideSteps = () => {
    setStepsHidden(true);
    try {
      localStorage.setItem(hideKey(user?.id), '1');
    } catch {
      /* sem armazenamento: esconde só nesta visita */
    }
  };

  const kpis = [
    { key: 'income', label: 'Receitas recebidas', tone: 'receita', value: summary?.income.realized, foot: 'A receber', footValue: summary?.income.pending },
    { key: 'expense', label: 'Despesas pagas', tone: 'despesa', value: summary?.expense.realized, foot: 'A pagar', footValue: summary?.expense.pending },
    { key: 'result', label: 'Resultado do mês', tone: 'tinta', value: summary?.result, foot: 'Lançamentos', count: summary?.transactions },
  ];

  return (
    <div className={`${styles.page} ${loading && data ? styles.refreshing : ''}`}>
      <header className={styles.head}>
        <div>
          <h1 className={styles.title}>
            {isNewUser ? 'Bem-vindo' : greeting()}, {firstName}
          </h1>
          <p className={styles.sub}>{isNewUser ? 'Sua conta está pronta. Vamos organizar as coisas?' : 'Aqui está o resumo do seu mês.'}</p>
        </div>

        <div className={styles.actions}>
          <div className={styles.month} role="group" aria-label="Mês de referência">
            <button onClick={() => shiftMonth(-1)} aria-label="Mês anterior">
              <ChevronLeft size={17} strokeWidth={1.8} />
            </button>
            <span aria-live="polite">{monthLabel(month)}</span>
            <button onClick={() => shiftMonth(1)} aria-label="Próximo mês">
              <ChevronRight size={17} strokeWidth={1.8} />
            </button>
          </div>
          <Button icon={Plus} to="/app/lancamentos">
            Novo lançamento
          </Button>
        </div>
      </header>

      {/* Indicadores */}
      <section className={styles.hero}>
        <article className={`${styles.card} ${styles.balance}`}>
          <span className={styles.k}>
            Saldo total{accounts.length > 0 && ` em ${accounts.length === 1 ? '1 conta' : `${accounts.length} contas`}`}
          </span>
          <Money value={summary?.totalBalance ?? 0} size="lg" className={styles.big} />
          {accounts.length > 0 ? (
            <div className={styles.split}>
              {accounts.slice(0, 3).map((a) => (
                <span key={a.id}>
                  {a.name} <b className="num">{formatMoney(a.balance).replace('R$ ', '')}</b>
                </span>
              ))}
            </div>
          ) : (
            <p className={styles.hint}>
              <Link to="/app/contas">Cadastre uma conta</Link> para ver seu saldo aqui.
            </p>
          )}
        </article>

        {kpis.map((kpi) => (
          <article key={kpi.key} className={`${styles.card} ${styles.kpi}`}>
            <span className={styles.k}>
              <i className={styles.dot} style={{ background: `var(--${kpi.tone})` }} />
              {kpi.label}
            </span>
            <Money
              value={kpi.value ?? 0}
              prefix={kpi.key === 'result' && (kpi.value ?? 0) > 0 ? '+' : ''}
              size="md"
              className={styles.mid}
              tone={kpi.key === 'result' && kpi.value ? (kpi.value > 0 ? 'receita' : 'despesa') : undefined}
            />
            <div className={styles.foot}>
              <span>{kpi.foot}</span>
              <b className="num">{kpi.footValue != null ? formatMoney(kpi.footValue).replace('R$ ', '') : (kpi.count ?? '—')}</b>
            </div>
          </article>
        ))}
      </section>

      {summary?.overdue.count > 0 && (
        <Link to="/app/lancamentos" className={styles.alert}>
          <AlertTriangle size={18} strokeWidth={1.8} />
          <span>
            {summary.overdue.count === 1 ? '1 conta vencida' : `${summary.overdue.count} contas vencidas`} somando{' '}
            <b className="num">{formatMoney(summary.overdue.total)}</b>
          </span>
          <ArrowRight size={16} strokeWidth={1.8} className={styles.alertArrow} />
        </Link>
      )}

      {showSteps && (
        <article className={`${styles.card} ${styles.onboarding}`}>
          <div className={styles.cardHead}>
            <h2>Primeiros passos</h2>
            <div className={styles.stepsTools}>
              <span className={`${styles.progress} num`}>
                {doneCount} de {STEPS.length}
              </span>
              <button type="button" className={styles.hideSteps} onClick={hideSteps}>
                Ocultar
              </button>
            </div>
          </div>
          <div className={styles.bar} aria-hidden="true">
            <i style={{ width: `${(doneCount / STEPS.length) * 100}%` }} />
          </div>
          <ol className={styles.steps}>
            {stepList.map((step, i) => (
              <li key={step.key} className={`${step.done ? styles.done : ''} ${step === nextStep ? styles.next : ''}`}>
                <span className={styles.bullet}>{step.done ? <Check size={14} strokeWidth={2.6} /> : i + 1}</span>
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.text}</p>
                </div>
                {!step.done && (
                  <Link to={step.to} className={styles.stepLink} aria-label={`Ir: ${step.title}`}>
                    <ArrowRight size={16} strokeWidth={1.8} />
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </article>
      )}

      {/* Gráficos 1 e 2 */}
      <section className={styles.rowWide}>
        <ChartCard
          title="Receitas x despesas"
          subtitle="Recebido e pago nos últimos 6 meses"
          legend={[
            { label: 'Receitas', color: 'var(--receita)' },
            { label: 'Despesas', color: 'var(--despesa)' },
          ]}
          empty={data && isEmptySeries(data.comparison6, ['income', 'expense'])}
          emptyText="Quando você pagar ou receber lançamentos, a comparação aparece aqui."
        >
          {data && <IncomeExpenseChart data={data.comparison6} />}
        </ChartCard>

        <ChartCard
          title="Para onde foi o dinheiro"
          subtitle={`Despesas pagas em ${monthLabel(month).split(' ')[0].toLowerCase()}`}
          empty={data && !data.categories.items.length}
          emptyText="Nenhuma despesa paga neste mês."
        >
          {data && <CategoryBars items={data.categories.items} />}
        </ChartCard>
      </section>

      {/* Gráficos 3 e 4 */}
      <section className={styles.rowHalf}>
        <ChartCard title="Evolução do saldo" subtitle="Saldo total no fim de cada mês" empty={data && isEmptySeries(data.evolution, ['balance'])}>
          {data && <BalanceChart data={data.evolution} />}
        </ChartCard>

        <ChartCard
          title="Despesas mensais"
          subtitle="Últimos 12 meses"
          legend={[
            { label: 'Pagas', color: 'var(--despesa)' },
            { label: 'Com pendentes', color: 'var(--ambar)', dashed: true },
          ]}
          empty={data && isEmptySeries(data.comparison12, ['expense', 'expensePending'])}
        >
          {data && <ExpenseTrendChart data={data.comparison12} />}
        </ChartCard>
      </section>

      {/* Orçamento e metas */}
      {summary && (summary.budget || summary.goals.length > 0) && (
        <section className={styles.rowHalf}>
          <article className={styles.card}>
            <div className={styles.cardHead}>
              <h2>Orçamento do mês</h2>
              <Link to="/app/orcamentos" className={styles.more}>
                Orçamentos <ArrowRight size={14} strokeWidth={1.8} />
              </Link>
            </div>
            {!summary.budget ? (
              <p className={styles.listEmpty}>
                Nenhum orçamento para este mês. <Link to="/app/orcamentos">Definir limites</Link>
              </p>
            ) : (
              <>
                <div className={styles.budgetTotal}>
                  <span className="num">
                    {formatMoney(summary.budget.totals.spent)} de {formatMoney(summary.budget.totals.limit)}
                  </span>
                  <b className={`num ${styles[`state_${summary.budget.totals.state}`]}`}>{String(summary.budget.totals.percent).replace('.', ',')}%</b>
                </div>
                <div className={`${styles.budgetBar} ${styles[`state_${summary.budget.totals.state}`]}`} aria-hidden="true">
                  <i style={{ width: `${Math.min(summary.budget.totals.percent, 100)}%` }} />
                </div>
                {summary.budget.alerts.length === 0 ? (
                  <p className={styles.budgetOk}>
                    <Check size={15} strokeWidth={2.4} /> Todas as categorias abaixo de 80% do limite.
                  </p>
                ) : (
                  <ul className={styles.rows}>
                    {summary.budget.alerts.slice(0, 4).map((a) => (
                      <li key={a.categoryId}>
                        <AlertTriangle size={16} strokeWidth={1.8} className={styles[`state_${a.state}`]} />
                        <span className={styles.desc}>
                          {a.name}
                          <small>{a.state === 'over' ? 'Limite estourado' : 'Passou de 80% do limite'}</small>
                        </span>
                        <b className={`num ${styles[`state_${a.state}`]}`}>{String(a.percent).replace('.', ',')}%</b>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </article>

          <article className={styles.card}>
            <div className={styles.cardHead}>
              <h2>Metas em andamento</h2>
              <Link to="/app/metas" className={styles.more}>
                Metas <ArrowRight size={14} strokeWidth={1.8} />
              </Link>
            </div>
            {summary.goals.length === 0 ? (
              <p className={styles.listEmpty}>
                Nenhuma meta ativa. <Link to="/app/metas">Criar uma meta</Link>
              </p>
            ) : (
              <ul className={styles.goals}>
                {summary.goals.map((g) => (
                  <li key={g.id}>
                    <div className={styles.goalLine}>
                      <span>{g.name}</span>
                      <b className="num">{Math.round(g.progressDisplay)}%</b>
                    </div>
                    <div className={styles.goalBar} aria-hidden="true">
                      <i style={{ width: `${g.progressDisplay}%`, background: g.color }} />
                    </div>
                    <small className="num">
                      {formatMoney(g.savedAmount)} de {formatMoney(g.targetAmount)}
                    </small>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>
      )}

      {/* Listas */}
      <section className={styles.rowHalf}>
        <article className={styles.card}>
          <div className={styles.cardHead}>
            <h2>Últimas movimentações</h2>
            <Link to="/app/contas" className={styles.more}>
              Ver contas <ArrowRight size={14} strokeWidth={1.8} />
            </Link>
          </div>
          {lists.recent.length === 0 ? (
            <p className={styles.listEmpty}>Nada se moveu ainda. As entradas e saídas aparecem aqui quando você paga ou recebe algo.</p>
          ) : (
            <ul className={styles.rows}>
              {lists.recent.map((m) => (
                <li key={m.id}>
                  <span className={`${styles.ic} ${m.type === 'in' ? styles.in : styles.out}`}>
                    {m.type === 'in' ? <ArrowDownLeft size={15} strokeWidth={2} /> : <ArrowUpRight size={15} strokeWidth={2} />}
                  </span>
                  <span className={styles.desc}>
                    {m.description}
                    <small>
                      {m.account} · {formatDay(m.date)}
                    </small>
                  </span>
                  <b className={`${m.type === 'in' ? styles.pos : ''} num`}>
                    {m.type === 'in' ? '+' : '−'} {formatMoney(m.amount).replace('R$ ', '')}
                  </b>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className={styles.card}>
          <div className={styles.cardHead}>
            <h2>Próximos vencimentos</h2>
            <Link to="/app/lancamentos" className={styles.more}>
              Lançamentos <ArrowRight size={14} strokeWidth={1.8} />
            </Link>
          </div>
          {lists.upcoming.length === 0 ? (
            <p className={styles.listEmpty}>Nenhuma conta pendente com vencimento. Tudo em dia.</p>
          ) : (
            <ul className={styles.rows}>
              {lists.upcoming.map((t) => {
                const [day, mon] = formatDay(t.dueDate).split(' ');
                return (
                  <li key={t.id}>
                    <span className={styles.cal}>
                      <b>{day}</b>
                      <small>{mon}</small>
                    </span>
                    <span className={styles.desc}>
                      {t.kind === 'invoice' ? (
                        // Fatura de cartão: as parcelas aparecem somadas, com link para pagar
                        <Link to="/app/cartoes" className={styles.invoiceLink}>
                          {t.description}
                        </Link>
                      ) : (
                        t.description
                      )}
                      <small>{t.account}</small>
                    </span>
                    <StatusTag status={t.displayStatus} />
                    <b className="num">{formatMoney(t.amount).replace('R$ ', '')}</b>
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      </section>
    </div>
  );
}
