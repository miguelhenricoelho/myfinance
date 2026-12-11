import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import Button from '../../components/Button/Button';
import styles from './Dashboard.module.css';

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 5) return 'Boa noite';
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
};

const monthLabel = (date) => {
  const text = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const kpis = [
  { key: 'income', label: 'Receitas recebidas', tone: 'receita', foot: 'Previsto' },
  { key: 'expense', label: 'Despesas pagas', tone: 'despesa', foot: 'Pendentes' },
  { key: 'result', label: 'Resultado do mês', tone: 'tinta', foot: 'Lançamentos' },
];

const steps = [
  { title: 'Cadastrar suas contas financeiras', text: 'Conta corrente, poupança, carteira: cada uma com o saldo de hoje.' },
  { title: 'Registrar as primeiras receitas e despesas', text: 'Marque como pago ou recebido e o saldo se atualiza sozinho.' },
  { title: 'Acompanhar o mês pelo painel', text: 'Saldo, resultado, contas a vencer e para onde o dinheiro está indo.' },
];

export default function Dashboard() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });


  const shiftMonth = (delta) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div>
          <h1 className={styles.title}>
            {greeting()}
          </h1>
          <p className={styles.sub}>
            Aqui está o resumo do seu mês.
          </p>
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
          <Button icon={Plus} disabled title="Disponível na próxima entrega">
            Novo lançamento
          </Button>
        </div>
      </header>

      <section className={styles.hero}>
        <article className={`${styles.card} ${styles.balance}`}>
          <span className={styles.k}>Saldo total</span>
          <p className={`${styles.big} num`}>
            R$ 0<small>,00</small>
          </p>
          <p className={styles.hint}>Cadastre uma conta para ver seu saldo aqui.</p>
        </article>

        {kpis.map((kpi) => (
          <article key={kpi.key} className={`${styles.card} ${styles.kpi}`}>
            <span className={styles.k}>
              <i className={styles.dot} style={{ background: `var(--${kpi.tone})` }} />
              {kpi.label}
            </span>
            <p className={`${styles.mid} num`}>
              0<small>,00</small>
            </p>
            <div className={styles.foot}>
              <span>{kpi.foot}</span>
              <b className="num">—</b>
            </div>
          </article>
        ))}
      </section>

      <section className={styles.grid}>
        <article className={`${styles.card} ${styles.onboarding}`}>
          <div className={styles.cardHead}>
            <h2>Primeiros passos</h2>
            <span className={`${styles.progress} num`}>0 de 3</span>
          </div>
          <div className={styles.bar} aria-hidden="true">
            <i style={{ width: '0%' }} />
          </div>

          <ol className={styles.steps}>
            {steps.map((step, i) => (
              <li key={step.title}>
                <span className={styles.bullet}>{i + 1}</span>
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.text}</p>
                </div>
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
          <p className={styles.hint}>Os gráficos aparecem assim que houver lançamentos no período.</p>
        </article>
      </section>
    </div>
  );
}
