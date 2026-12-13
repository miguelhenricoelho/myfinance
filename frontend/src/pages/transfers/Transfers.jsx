import { useCallback, useState } from 'react';
import { ArrowLeftRight, ArrowRight, Ban, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import EmptyState from '../../components/EmptyState/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import StatusTag from '../../components/StatusTag/StatusTag';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { transfersApi } from '../../services/transfers/transfers';
import { accountsApi } from '../../services/accounts/accounts';
import { parseApiError } from '../../services/api/api';
import { formatDay, formatMoney } from '../../utils/format/format';
import TransferForm from './TransferForm';
import styles from './Transfers.module.css';

const loadAccounts = () => accountsApi.list({ status: 'active' }).then((r) => r.items);

export default function Transfers() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [canceling, setCanceling] = useState(null);
  const [busy, setBusy] = useState(false);

  const { data: accounts, reload: reloadAccounts } = useResource(loadAccounts, []);
  const loader = useCallback(() => transfersApi.list({ page, limit: 15 }), [page]);
  const { data, loading, reload } = useResource(loader, { items: [], totalPages: 1 });

  const save = async (payload) => {
    await transfersApi.create(payload);
    toast.success('Transferência feita. Os saldos foram atualizados.');
    setCreating(false);
    reload();
    reloadAccounts();
  };

  const confirmCancel = async () => {
    setBusy(true);
    try {
      await transfersApi.cancel(canceling.id);
      toast.success('Transferência cancelada. O valor voltou para a conta de origem.');
      setCanceling(null);
      reload();
      reloadAccounts();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const notEnoughAccounts = accounts.length < 2;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Transferências"
        subtitle="Dinheiro que muda de conta, sem virar receita nem despesa."
        actions={
          <Button icon={Plus} onClick={() => setCreating(true)} disabled={notEnoughAccounts}>
            Nova transferência
          </Button>
        }
      />

      {!loading && data.items.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title={notEnoughAccounts ? 'Você precisa de duas contas' : 'Nenhuma transferência ainda'}
          text={
            notEnoughAccounts
              ? 'Cadastre pelo menos duas contas ativas para mover dinheiro entre elas.'
              : 'Passou dinheiro da conta corrente para a poupança? Registre aqui para os saldos ficarem certos.'
          }
          action={
            notEnoughAccounts ? (
              <Button to="/app/contas">Ir para Contas</Button>
            ) : (
              <Button icon={Plus} onClick={() => setCreating(true)}>
                Fazer transferência
              </Button>
            )
          }
        />
      ) : (
        <section className={`${styles.list} ${loading ? styles.loading : ''}`}>
          <ul>
            {data.items.map((t, i) => {
              const canceled = t.status === 'canceled';
              return (
                <li key={t.id} className={canceled ? styles.canceled : ''} style={{ '--i': i }}>
                  <span className={`${styles.date} num`}>{formatDay(t.transferDate)}</span>
                  <div className={styles.flow}>
                    <span className={styles.acc}>{t.source?.name}</span>
                    <span className={styles.arrow}>
                      <ArrowRight size={15} strokeWidth={2} />
                    </span>
                    <span className={styles.acc}>{t.destination?.name}</span>
                  </div>
                  <span className={styles.desc}>{t.description || 'Transferência entre contas'}</span>
                  {canceled ? <StatusTag status="canceled" label="Cancelada" /> : <span />}
                  <b className={`${styles.amount} num`}>{formatMoney(t.amount)}</b>
                  <div className={styles.actions}>
                    {!canceled && (
                      <button className={styles.icon} onClick={() => setCanceling(t)} aria-label="Cancelar transferência" title="Cancelar e devolver">
                        <Ban size={16} strokeWidth={1.7} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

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

      {creating && <TransferForm accounts={accounts} onClose={() => setCreating(false)} onSave={save} />}

      <ConfirmDialog
        open={Boolean(canceling)}
        title="Cancelar transferência?"
        message={`${formatMoney(canceling?.amount || 0)} voltam de ${canceling?.destination?.name} para ${canceling?.source?.name}. A transferência fica no histórico como cancelada.`}
        confirmLabel="Cancelar transferência"
        loading={busy}
        onConfirm={confirmCancel}
        onClose={() => setCanceling(null)}
      />
    </div>
  );
}
