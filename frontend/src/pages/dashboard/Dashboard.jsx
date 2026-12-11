import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import { useAuth } from '../../contexts/auth/useAuth';
import { useResource } from '../../hooks/useResource/useResource';
import { accountsApi } from '../../services/accounts/accounts';
import { transactionsApi } from '../../services/transactions/transactions';
import { formatMoney, monthBounds, monthLabel } from '../../utils/format/format';
import styles from './Dashboard.module.css';

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 5) return 'Boa noite';
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
};

// Dados que não dependem do mês: contas e progresso dos primeiros passos
const loadOverview = async () => {
  const [accounts, anyTransaction, anySettled] = await Promise.all([
    accountsApi.list({ status: 'active' }),
    transactionsApi.list({ limit: 1 }),
    transactionsApi.list({ status: 'settled', limit: 1 }),
  ]);
  return { accounts, hasTransactions: anyTransaction.total > 0, hasSettled: anySettled.total > 0 };
};

export default function Dashboard() {
  const { user, isNewUser } = useAuth();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  const { data: overview } = useResource(loadOverview, null);

  // RN009: indicadores do mês selecionado
  const monthLoader = useCallback(() => transactionsApi.list({ ...monthBounds(month), limit: 1 }).then((r) => r.summary), [month]);
  const { data: summary } = useResource(monthLoader, null);

  const shiftMonth = (delta) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  const firstName = user?.name?.split(' ')[0] ?? '';
  const accounts = overview?.accounts.items ?? [];

  const steps = [
    {
      title: 'Cadastrar suas contas financeiras',
      text: 'Conta corrente, poupança, carteira: cada uma com o saldo de hoje.',
      done: accounts.length > 0,
      to: '/app/contas',
    },
    {
      title: 'Registrar as primeiras receitas e despesas',
      text: 'Com categoria, conta e vencimento.',
      done: Boolean(overview?.hasTransactions),
      to: '/app/lancamentos',
    },
    {
      title: 'Pagar ou receber um lançamento',
      text: 'É nesse momento que o saldo da conta muda.',
      done: Boolean(overview?.hasSettled),
      to: '/app/lancamentos',
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  const kpis = [
    { key: 'income', label: 'Receitas recebidas', tone: 'receita', value: summary?.income.realized, foot: 'A receber', footValue: summary?.income.pending },
    { key: 'expense', label: 'Despesas pagas', tone: 'despesa', value: summary?.expense.realized, foot: 'A pagar', footValue: summary?.expense.pending },
    { key: 'result', label: 'Resultado do mês', tone: 'tinta', value: summary?.result, foot: 'Lançamentos', footValue: null, count: summary?.count },
  ];

  return (
    <div className={styles.page}>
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

      <section className={styles.hero}>
        <article className={`${styles.card} ${styles.balance}`}>
          <span className={styles.k}>
            Saldo total{accounts.length > 0 && ` em ${accounts.length === 1 ? '1 conta' : `${accounts.length} contas`}`}
          </span>
          <Money value={overview?.accounts.totalBalance ?? 0} size="lg" className={styles.big} />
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

      <section className={styles.grid}>
        <article className={`${styles.card} ${styles.onboarding}`}>
          <div className={styles.cardHead}>
            <h2>Primeiros passos</h2>
            <span className={`${styles.progress} num`}>{doneCount} de 3</span>
          </div>
          <div className={styles.bar} aria-hidden="true">
            <i style={{ width: `${(doneCount / 3) * 100}%` }} />
          </div>

          <ol className={styles.steps}>
            {steps.map((step, i) => (
              <li key={step.title} className={step.done ? styles.done : ''}>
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

        <article className={`${styles.card} ${styles.empty}`}>
          <div className={styles.cardHead}>
            <h2>Receitas x despesas</h2>
          </div>
          <div className={styles.ghostChart} aria-hidden="true">
            {[42, 58, 36, 64, 50, 72].map((h, i) => (
              <span key={i} style={{ '--h': `${h}%`, '--i': i }} />
            ))}
          </div>
          <p className={styles.hint}>Os gráficos do painel chegam na parte 3.</p>
        </article>
      </section>
    </div>
  );
}
