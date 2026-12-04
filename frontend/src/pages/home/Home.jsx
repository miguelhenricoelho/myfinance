import { ArrowDownLeft, ArrowRight, ArrowUpRight, BarChart3, CreditCard, PiggyBank, Repeat, Target, Wallet } from 'lucide-react';
import Logo from '../../components/Logo/Logo';
import Button from '../../components/Button/Button';
import Reveal from '../../components/Reveal/Reveal';
import { useAuth } from '../../contexts/auth/useAuth';
import { useCountUp } from '../../hooks/useCountUp/useCountUp';
import { splitCents } from '../../utils/format/format';
import styles from './Home.module.css';

const YEAR = new Date().getFullYear();

const ticker = ['Contas', 'Receitas', 'Despesas', 'Cartões', 'Parcelas', 'Transferências', 'Metas', 'Orçamentos', 'Relatórios'];

const steps = [
  { n: '01', title: 'Cadastre suas contas', text: 'Conta corrente, poupança, carteira ou dinheiro em espécie, cada uma com o saldo de hoje.' },
  { n: '02', title: 'Registre o que entra e sai', text: 'Lance receitas e despesas com categoria e vencimento. Marque como pago quando pagar.' },
  { n: '03', title: 'Enxergue o mês inteiro', text: 'O painel mostra saldo, resultado, contas a vencer e para onde o dinheiro está indo.' },
];

const features = [
  { icon: Wallet, title: 'Contas e saldos', text: 'Saldo de cada conta calculado a partir do que realmente entrou e saiu.' },
  { icon: Repeat, title: 'Despesas recorrentes', text: 'Aluguel, internet, academia: cadastre uma vez e acompanhe todo mês.' },
  { icon: CreditCard, title: 'Cartões e parcelas', text: 'Faturas, limite disponível e compras parceladas sem contar nada duas vezes.' },
  { icon: Target, title: 'Metas', text: 'Reserva de emergência, viagem, notebook novo. Aportes e progresso num só lugar.' },
  { icon: PiggyBank, title: 'Orçamentos', text: 'Limites por categoria com aviso quando você chega a 80% do valor.' },
  { icon: BarChart3, title: 'Relatórios', text: 'Receitas, despesas e fluxo de caixa com filtros e exportação em CSV.' },
];

function HeroPreview() {
  const balance = useCountUp(1248035, { delay: 500 });
  const { int, cents } = splitCents(balance);

  return (
    <div className={styles.preview} aria-hidden="true">
      <div className={`${styles.pCard} ${styles.pBalance}`}>
        <span className={styles.pK}>Saldo total em 3 contas</span>
        <p className={`${styles.pBig} num`}>
          R$ {int}
          <small>,{cents}</small>
        </p>
        <div className={styles.pSplit}>
          <span>
            Nubank <b className="num">8.210,00</b>
          </span>
          <span>
            Itaú <b className="num">3.770,35</b>
          </span>
          <span>
            Carteira <b className="num">500,00</b>
          </span>
        </div>
      </div>

      <div className={`${styles.pCard} ${styles.pChart}`}>
        <div className={styles.pHead}>
          <span>Receitas x despesas</span>
          <span className={styles.pLegend}>
            <i className={styles.lIn} />
            <i className={styles.lOut} />
          </span>
        </div>
        <div className={styles.bars}>
          {[
            [62, 48],
            [66, 58],
            [78, 54],
            [66, 72],
            [88, 58],
            [74, 46],
          ].map(([a, b], i) => (
            <div key={i} className={styles.barPair} style={{ '--i': i }}>
              <span style={{ height: `${a}%` }} className={styles.bIn} />
              <span style={{ height: `${b}%` }} className={styles.bOut} />
            </div>
          ))}
        </div>
      </div>

      <div className={`${styles.pCard} ${styles.pRows}`}>
        <div className={styles.pRow}>
          <span className={`${styles.pIc} ${styles.icIn}`}>
            <ArrowDownLeft size={14} strokeWidth={2} />
          </span>
          <span className={styles.pDesc}>
            Salário<small>Nubank · 05 dez</small>
          </span>
          <b className={`${styles.pos} num`}>+4.200,00</b>
        </div>
        <div className={styles.pRow}>
          <span className={`${styles.pIc} ${styles.icOut}`}>
            <ArrowUpRight size={14} strokeWidth={2} />
          </span>
          <span className={styles.pDesc}>
            Mercado<small>Alimentação · ontem</small>
          </span>
          <b className="num">−186,32</b>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const { isAuthenticated } = useAuth();

  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <div className={styles.navInner}>
          <Logo />
          <nav className={styles.navLinks} aria-label="Seções">
            <a href="#como-funciona">Como funciona</a>
            <a href="#recursos">Recursos</a>
          </nav>
          <div className={styles.navCta}>
            {isAuthenticated ? (
              <Button to="/app" size="sm" iconRight={ArrowRight}>
                Abrir o painel
              </Button>
            ) : (
              <>
                <Button to="/entrar" variant="ghost" size="sm">
                  Entrar
                </Button>
                <Button to="/criar-conta" size="sm">
                  Criar conta
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Gestão financeira pessoal</p>
            <h1 className={styles.h1}>
              Seu dinheiro,
              <br />
              <em>em ordem.</em>
            </h1>
            <p className={styles.lead}>
              Contas, receitas, despesas e metas organizadas em um só lugar. Saiba quanto você tem, quanto ainda vai pagar e para onde o
              dinheiro está indo.
            </p>
            <div className={styles.heroCta}>
              <Button to={isAuthenticated ? '/app' : '/criar-conta'} size="lg" iconRight={ArrowRight}>
                {isAuthenticated ? 'Abrir o painel' : 'Começar agora'}
              </Button>
              {!isAuthenticated && (
                <Button to="/entrar" size="lg" variant="secondary">
                  Já tenho conta
                </Button>
              )}
            </div>
            <p className={styles.note}>Gratuito, sem anúncios e com seus dados só para você.</p>
          </div>

          <HeroPreview />
        </section>

        <div className={styles.ticker} aria-hidden="true">
          <div className={styles.track}>
            {[...ticker, ...ticker].map((word, i) => (
              <span key={`${word}-${i}`}>{word}</span>
            ))}
          </div>
        </div>

        <section id="como-funciona" className={styles.section}>
          <Reveal className={styles.sectionHead}>
            <p className={styles.eyebrow}>Como funciona</p>
            <h2 className={styles.h2}>
              Três passos para sair do <em>achismo.</em>
            </h2>
          </Reveal>

          <ol className={styles.steps}>
            {steps.map((step, i) => (
              <Reveal as="li" key={step.n} delay={i * 120} className={styles.step}>
                <span className={`${styles.stepN} num`}>{step.n}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </Reveal>
            ))}
          </ol>
        </section>

        <section className={styles.principle}>
          <div className={styles.principleInner}>
            <Reveal className={styles.principleCopy}>
              <p className={`${styles.eyebrow} ${styles.onDark}`}>O princípio</p>
              <h2 className={styles.h2Dark}>
                Pendente <em>não é</em> pago.
              </h2>
              <p>
                Cadastrar uma conta a pagar não tira dinheiro do seu saldo. A saída só acontece quando você marca como paga, na conta de
                onde o dinheiro saiu. Assim o saldo mostra o que você tem de verdade, e o que ainda vai pagar fica separado.
              </p>
            </Reveal>

            <Reveal delay={150} className={styles.compare}>
              <div className={styles.state}>
                <span className={styles.stateLabel}>Aluguel cadastrado</span>
                <div className={styles.stateRow}>
                  <span>Aluguel · vence dia 10</span>
                  <em className={styles.pending}>Pendente</em>
                </div>
                <p className={`${styles.stateBal} num`}>
                  R$ 3.770<small>,35</small>
                </p>
                <span className={styles.stateFoot}>Saldo do Itaú não muda</span>
              </div>
              <ArrowRight className={styles.compareArrow} size={22} strokeWidth={1.5} />
              <div className={styles.state}>
                <span className={styles.stateLabel}>Aluguel pago</span>
                <div className={styles.stateRow}>
                  <span>Aluguel · pago dia 10</span>
                  <em className={styles.paid}>Pago</em>
                </div>
                <p className={`${styles.stateBal} num`}>
                  R$ 2.420<small>,35</small>
                </p>
                <span className={styles.stateFoot}>Saída de 1.350,00 registrada</span>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="recursos" className={`${styles.section} ${styles.featuresWrap}`}>
          <div className={styles.featuresAside}>
            <Reveal>
              <p className={styles.eyebrow}>Recursos</p>
              <h2 className={styles.h2}>
                Tudo o que mexe com o seu <em>dinheiro.</em>
              </h2>
              <p className={styles.asideText}>Do cafezinho no débito à parcela do notebook, cada movimento entra no lugar certo.</p>
            </Reveal>
          </div>

          <div className={styles.features}>
            {features.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} delay={(i % 2) * 100} className={styles.feature}>
                <span className={styles.featureIc}>
                  <Icon size={22} strokeWidth={1.5} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <section className={styles.final}>
          <Reveal className={styles.finalInner}>
            <h2 className={styles.finalTitle}>
              Comece hoje com o <em>saldo de hoje.</em>
            </h2>
            <Button to={isAuthenticated ? '/app' : '/criar-conta'} size="lg" iconRight={ArrowRight}>
              {isAuthenticated ? 'Abrir o painel' : 'Criar minha conta'}
            </Button>
          </Reveal>
        </section>
      </main>

      <footer className={styles.footer}>
        <Logo />
        <p>Sua vida financeira organizada em um só lugar.</p>
        <p className={styles.copy}>© {YEAR} MyFinance</p>
      </footer>
    </div>
  );
}
