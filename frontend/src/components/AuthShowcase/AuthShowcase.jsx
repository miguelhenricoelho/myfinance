import { ArrowDownLeft, ArrowUpRight, Check } from 'lucide-react';
import styles from './AuthShowcase.module.css';

const copy = {
  login: {
    quote: (
      <>
        Pendente <em>não é</em> pago.
      </>
    ),
    text: 'O saldo só muda quando o dinheiro se move de verdade. Contas a pagar ficam à vista, sem bagunçar o que você tem.',
  },
  register: {
    quote: (
      <>
        Comece pelo que <em>você já tem.</em>
      </>
    ),
    text: 'Cadastre suas contas com o saldo de hoje e o MyFinance acompanha cada entrada e saída a partir daí.',
  },
};

export default function AuthShowcase({ variant = 'login' }) {
  const { quote, text } = copy[variant];

  return (
    <div className={styles.wrap}>
      <div className={styles.copy}>
        <p className={styles.quote}>{quote}</p>
        <p className={styles.text}>{text}</p>
      </div>

      <div className={styles.stage}>
        <div className={`${styles.card} ${styles.balance}`}>
          <span className={styles.k}>Saldo total</span>
          <p className={`${styles.big} num`}>
            R$ 12.480<small>,35</small>
          </p>
          <div className={styles.split}>
            <span>
              Recebido <b className={`${styles.pos} num`}>+4.950,00</b>
            </span>
            <span>
              Pago <b className="num">−3.037,60</b>
            </span>
          </div>
        </div>

        <div className={`${styles.card} ${styles.rows}`}>
          <div className={styles.row}>
            <span className={`${styles.ic} ${styles.in}`}>
              <ArrowDownLeft size={15} strokeWidth={2} />
            </span>
            <span className={styles.desc}>
              Freelance<small>Nubank · hoje</small>
            </span>
            <b className={`${styles.pos} num`}>+750,00</b>
          </div>
          <div className={styles.row}>
            <span className={`${styles.ic} ${styles.out}`}>
              <ArrowUpRight size={15} strokeWidth={2} />
            </span>
            <span className={styles.desc}>
              Aluguel<small>Pendente · vence dia 10</small>
            </span>
            <b className={`${styles.muted} num`}>1.350,00</b>
          </div>
        </div>

        <div className={`${styles.card} ${styles.paid}`}>
          <span className={styles.check}>
            <Check size={14} strokeWidth={2.6} />
          </span>
          Energia paga · saldo atualizado
        </div>
      </div>
    </div>
  );
}
