import { useCallback, useState } from 'react';
import { History, Pencil, Plus, Power, Trash2, Wallet } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import EmptyState from '../../components/EmptyState/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import StatusTag from '../../components/StatusTag/StatusTag';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { accountsApi, ACCOUNT_TYPES } from '../../services/accounts/accounts';
import { parseApiError } from '../../services/api/api';
import { formatMoney } from '../../utils/format/format';
import AccountForm from './AccountForm';
import AccountHistory from './AccountHistory';
import styles from './Accounts.module.css';
import { bankStyle } from '../../utils/banks/banks';
import { TYPE_ICONS } from './accountIcons';


const loadAccounts = () => accountsApi.list({ status: 'all' });

export default function Accounts() {
  const toast = useToast();
  const { data, loading, error, reload } = useResource(loadAccounts, { items: [], totalBalance: 0 });
  const [editing, setEditing] = useState(null); // null | 'new' | conta
  const [history, setHistory] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const active = data.items.filter((a) => a.status === 'active');
  const inactive = data.items.filter((a) => a.status === 'inactive');

  const save = useCallback(
    async (payload) => {
      if (editing === 'new') {
        await accountsApi.create(payload);
        toast.success('Conta criada.');
      } else {
        await accountsApi.update(editing.id, payload);
        toast.success('Conta atualizada.');
      }
      setEditing(null);
      reload();
    },
    [editing, reload, toast],
  );

  const confirmRemove = async () => {
    setBusy(true);
    try {
      const result = await accountsApi.remove(removing.id);
      toast.success(result.message);
      setRemoving(null);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const reactivate = async (account) => {
    try {
      await accountsApi.update(account.id, { status: 'active' });
      toast.success(`${account.name} voltou a ficar ativa.`);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const renderCard = (account, i) => {
    const Icon = TYPE_ICONS[account.type] || Wallet;
    const isInactive = account.status === 'inactive';
    const bank = bankStyle(account.institution, account.name);

    return (
      <article
        key={account.id}
        className={`${styles.card} ${bank ? styles.cardBank : ''} ${isInactive ? styles.cardOff : ''}`}
        style={{ '--i': i, ...bank }}
      >
        <div className={styles.cardTop}>
          <span className={styles.typeIc}>
            <Icon size={19} strokeWidth={1.6} />
          </span>
          <div className={styles.cardName}>
            <h3>{account.name}</h3>
            <span>
              {ACCOUNT_TYPES[account.type]}
              {account.institution && ` · ${account.institution}`}
            </span>
          </div>
          {isInactive && <StatusTag status="inactive" />}
        </div>

        <Money value={account.balance} size="md" tone={account.balance < 0 ? 'despesa' : undefined} />
        <p className={styles.initial}>
          Saldo inicial <b className="num">{formatMoney(account.initialBalance)}</b>
        </p>

        <div className={styles.cardActions}>
          <button onClick={() => setHistory(account)}>
            <History size={16} strokeWidth={1.7} /> Histórico
          </button>
          <button onClick={() => setEditing(account)}>
            <Pencil size={15} strokeWidth={1.7} /> Editar
          </button>
          {isInactive ? (
            <button onClick={() => reactivate(account)}>
              <Power size={15} strokeWidth={1.7} /> Reativar
            </button>
          ) : (
            <button className={styles.danger} onClick={() => setRemoving(account)}>
              <Trash2 size={15} strokeWidth={1.7} /> {account.hasMovements ? 'Desativar' : 'Excluir'}
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Contas"
        subtitle="Onde o seu dinheiro está guardado."
        actions={
          <Button icon={Plus} onClick={() => setEditing('new')}>
            Nova conta
          </Button>
        }
      />

      {error && <p className={styles.formError}>{error}</p>}

      {!loading && data.items.length === 0 && !error && (
        <EmptyState
          icon={Wallet}
          title="Nenhuma conta ainda"
          text="Cadastre sua conta corrente, poupança ou carteira com o saldo de hoje para começar."
          action={
            <Button icon={Plus} onClick={() => setEditing('new')}>
              Cadastrar primeira conta
            </Button>
          }
        />
      )}

      {active.length > 0 && (
        <>
          <section className={styles.total}>
            <span className={styles.k}>Saldo total em {active.length === 1 ? '1 conta ativa' : `${active.length} contas ativas`}</span>
            <Money value={data.totalBalance} size="lg" tone="light" />
          </section>
          <div className={styles.grid}>{active.map(renderCard)}</div>
        </>
      )}

      {inactive.length > 0 && (
        <section>
          <h2 className={styles.sectionTitle}>Desativadas</h2>
          <div className={styles.grid}>{inactive.map(renderCard)}</div>
        </section>
      )}

      {editing && <AccountForm open account={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSave={save} />}
      {history && <AccountHistory account={history} onClose={() => setHistory(null)} />}

      <ConfirmDialog
        open={Boolean(removing)}
        title={removing?.hasMovements ? 'Desativar conta?' : 'Excluir conta?'}
        message={
          removing?.hasMovements
            ? `${removing?.name} tem movimentações, então não pode ser apagada. Ela será desativada: o histórico fica guardado e você pode reativar depois.`
            : `${removing?.name} ainda não tem lançamentos e será excluída de vez.`
        }
        confirmLabel={removing?.hasMovements ? 'Desativar' : 'Excluir'}
        loading={busy}
        onConfirm={confirmRemove}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
