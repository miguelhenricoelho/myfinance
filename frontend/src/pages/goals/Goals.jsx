import { useCallback, useState } from 'react';
import { Archive, ArrowDownLeft, ArrowUpRight, History, Minus, Pencil, Plus, RotateCcw, Target } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import Modal from '../../components/Modal/Modal';
import EmptyState from '../../components/EmptyState/EmptyState';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import StatusTag from '../../components/StatusTag/StatusTag';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { goalsApi } from '../../services/goals/goals';
import { parseApiError } from '../../services/api/api';
import { formatDate, formatMoney } from '../../utils/format/format';
import GoalForm from './GoalForm';
import ContributionForm from './ContributionForm';
import styles from './Goals.module.css';

const loadGoals = () => goalsApi.list({ status: 'all' });

/** Anel de progresso. RN065: nunca passa de 100% no desenho. */
function Ring({ value, color }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg className={styles.ring} viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r={r} className={styles.ringTrack} />
      <circle
        cx="40"
        cy="40"
        r={r}
        className={styles.ringBar}
        style={{ stroke: color, strokeDasharray: c, '--offset': c * (1 - Math.min(value, 100) / 100), '--full': c }}
      />
    </svg>
  );
}

function GoalHistory({ goal, onClose }) {
  const loader = useCallback(() => goalsApi.history(goal.id), [goal.id]);
  const { data: items, loading } = useResource(loader, []);

  return (
    <Modal open onClose={onClose} title={goal.name} description="Aportes e retiradas da meta.">
      {!loading && items.length === 0 && <p className={styles.historyEmpty}>Nenhuma movimentação ainda.</p>}
      <ul className={styles.history}>
        {items.map((c) => (
          <li key={c.id}>
            <span className={`${styles.hIc} ${c.type === 'deposit' ? styles.in : styles.out}`}>
              {c.type === 'deposit' ? <ArrowDownLeft size={15} strokeWidth={2} /> : <ArrowUpRight size={15} strokeWidth={2} />}
            </span>
            <span className={styles.hDesc}>
              {c.description || (c.type === 'deposit' ? 'Aporte' : 'Retirada')}
              <small>{formatDate(c.movementDate)}</small>
            </span>
            <b className={`${c.type === 'deposit' ? styles.pos : ''} num`}>
              {c.type === 'deposit' ? '+' : '−'} {formatMoney(c.amount).replace('R$ ', '')}
            </b>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

export default function Goals() {
  const toast = useToast();
  const { data: goals, loading, reload } = useResource(loadGoals, []);
  const [editing, setEditing] = useState(null);
  const [contributing, setContributing] = useState(null); // { goal, type }
  const [history, setHistory] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [busy, setBusy] = useState(false);

  const current = goals.filter((g) => g.status !== 'archived');
  const archived = goals.filter((g) => g.status === 'archived');
  const savedTotal = current.reduce((acc, g) => acc + Math.round(g.savedAmount * 100), 0) / 100;

  const save = async (payload) => {
    if (editing === 'new') await goalsApi.create(payload);
    else await goalsApi.update(editing.id, payload);
    toast.success(editing === 'new' ? 'Meta criada.' : 'Meta atualizada.');
    setEditing(null);
    reload();
  };

  const contribute = async (payload) => {
    const before = contributing.goal.status;
    const updated = await goalsApi.contribute(contributing.goal.id, payload);
    if (before !== 'completed' && updated.status === 'completed') toast.success(`Meta "${updated.name}" concluída. Parabéns!`);
    else toast.success(payload.type === 'deposit' ? 'Aporte registrado.' : 'Retirada registrada.');
    setContributing(null);
    reload();
  };

  const confirmArchive = async () => {
    setBusy(true);
    try {
      await goalsApi.archive(archiving.id);
      toast.success('Meta arquivada.');
      setArchiving(null);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const restore = async (goal) => {
    try {
      await goalsApi.update(goal.id, { status: 'active' });
      toast.success(`${goal.name} voltou para as metas.`);
      reload();
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const card = (goal, i) => {
    const isArchived = goal.status === 'archived';
    const done = goal.status === 'completed';

    return (
      <article key={goal.id} className={`${styles.card} ${isArchived ? styles.off : ''}`} style={{ '--i': i }}>
        <div className={styles.top}>
          <div className={styles.ringWrap}>
            <Ring value={goal.progressDisplay} color={goal.color} />
            <span className={`${styles.percent} num`}>{Math.round(goal.progressDisplay)}%</span>
          </div>
          <div className={styles.title}>
            <h3>{goal.name}</h3>
            {goal.description && <p>{goal.description}</p>}
            <div className={styles.tags}>
              {done && <StatusTag status="active" label="Concluída" />}
              {goal.overdue && <StatusTag status="overdue" label="Prazo passou" />}
              {isArchived && <StatusTag status="inactive" label="Arquivada" />}
            </div>
          </div>
        </div>

        <div className={styles.amounts}>
          <Money value={goal.savedAmount} size="sm" />
          <span className="num">de {formatMoney(goal.targetAmount)}</span>
        </div>

        <p className={styles.meta}>
          {done
            ? 'Objetivo alcançado.'
            : goal.monthlyNeeded
              ? `Faltam ${formatMoney(goal.remainingAmount)}. Guardando ${formatMoney(goal.monthlyNeeded)} por mês, você chega até ${formatDate(goal.deadline)}.`
              : `Faltam ${formatMoney(goal.remainingAmount)}${goal.deadline ? `. Prazo: ${formatDate(goal.deadline)}` : ''}.`}
        </p>

        <div className={styles.actions}>
          {isArchived ? (
            <button onClick={() => restore(goal)}>
              <RotateCcw size={15} strokeWidth={1.8} /> Reativar
            </button>
          ) : (
            <>
              <button className={styles.primary} onClick={() => setContributing({ goal, type: 'deposit' })}>
                <Plus size={15} strokeWidth={2} /> Aportar
              </button>
              <button onClick={() => setContributing({ goal, type: 'withdrawal' })} disabled={goal.savedAmount <= 0}>
                <Minus size={15} strokeWidth={2} /> Retirar
              </button>
              <button className={styles.iconBtn} onClick={() => setHistory(goal)} aria-label="Histórico" title="Histórico">
                <History size={16} strokeWidth={1.7} />
              </button>
              <button className={styles.iconBtn} onClick={() => setEditing(goal)} aria-label="Editar" title="Editar">
                <Pencil size={15} strokeWidth={1.7} />
              </button>
              <button className={`${styles.iconBtn} ${styles.danger}`} onClick={() => setArchiving(goal)} aria-label="Arquivar" title="Arquivar">
                <Archive size={16} strokeWidth={1.7} />
              </button>
            </>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Metas"
        subtitle={current.length ? `${formatMoney(savedTotal)} guardados em ${current.length === 1 ? '1 meta' : `${current.length} metas`}.` : 'Objetivos para o seu dinheiro.'}
        actions={
          <Button icon={Plus} onClick={() => setEditing('new')}>
            Nova meta
          </Button>
        }
      />

      {!loading && goals.length === 0 && (
        <EmptyState
          icon={Target}
          title="Nenhuma meta ainda"
          text="Reserva de emergência, viagem, notebook novo. Defina o valor e o prazo e acompanhe cada aporte."
          action={
            <Button icon={Plus} onClick={() => setEditing('new')}>
              Criar primeira meta
            </Button>
          }
        />
      )}

      {current.length > 0 && <div className={styles.grid}>{current.map(card)}</div>}

      {archived.length > 0 && (
        <section>
          <h2 className={styles.sectionTitle}>Arquivadas</h2>
          <div className={styles.grid}>{archived.map(card)}</div>
        </section>
      )}

      {editing && <GoalForm goal={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSave={save} />}
      {contributing && (
        <ContributionForm goal={contributing.goal} initialType={contributing.type} onClose={() => setContributing(null)} onSave={contribute} />
      )}
      {history && <GoalHistory goal={history} onClose={() => setHistory(null)} />}

      <ConfirmDialog
        open={Boolean(archiving)}
        title="Arquivar meta?"
        message={`${archiving?.name} sai da lista principal, mas o histórico de aportes fica guardado e você pode reativar quando quiser.`}
        confirmLabel="Arquivar"
        tone="neutral"
        loading={busy}
        onConfirm={confirmArchive}
        onClose={() => setArchiving(null)}
      />
    </div>
  );
}
