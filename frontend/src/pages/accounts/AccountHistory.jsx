import { useCallback } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import Money from '../../components/Money/Money';
import { useResource } from '../../hooks/useResource/useResource';
import { accountsApi } from '../../services/accounts/accounts';
import { formatDate, formatMoney } from '../../utils/format/format';
import styles from './Accounts.module.css';

/** Histórico de movimentações (o que de fato entrou e saiu da conta). */
export default function AccountHistory({ account, onClose }) {
  const loader = useCallback(() => accountsApi.movements(account.id), [account.id]);
  const { data: items, loading, error } = useResource(loader, []);

  return (
    <Modal open onClose={onClose} title={account.name} description="Entradas e saídas efetivadas nesta conta." size="lg">
      <div className={styles.historyHead}>
        <div>
          <span className={styles.k}>Saldo atual</span>
          <Money value={account.balance} size="md" />
        </div>
        <div>
          <span className={styles.k}>Saldo inicial</span>
          <span className={`${styles.mono} num`}>{formatMoney(account.initialBalance)}</span>
        </div>
      </div>

      {error && <p className={styles.formError}>{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className={styles.historyEmpty}>Nenhuma movimentação ainda. Elas aparecem quando um lançamento desta conta é pago ou recebido.</p>
      )}

      <ul className={styles.history}>
        {items.map((m) => (
          <li key={m.id}>
            <span className={`${styles.hIc} ${m.type === 'in' ? styles.in : styles.out}`}>
              {m.type === 'in' ? <ArrowDownLeft size={15} strokeWidth={2} /> : <ArrowUpRight size={15} strokeWidth={2} />}
            </span>
            <span className={styles.hDesc}>
              {m.description || (m.type === 'in' ? 'Entrada' : 'Saída')}
              <small>{formatDate(m.movementDate)}</small>
            </span>
            <b className={`${m.type === 'in' ? styles.pos : ''} num`}>
              {m.type === 'in' ? '+' : '−'}
              {formatMoney(m.amount).replace('R$ ', '')}
            </b>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
