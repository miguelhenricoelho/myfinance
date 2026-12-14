import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, Plus } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import EmptyState from '../../components/EmptyState/EmptyState';
import StatusTag from '../../components/StatusTag/StatusTag';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { creditCardsApi, INVOICE_STATUS } from '../../services/credit-cards/creditCards';
import { accountsApi } from '../../services/accounts/accounts';
import { formatDay, formatMoney } from '../../utils/format/format';
import CardFace from './CardFace';
import CardForm from './CardForm';
import { invoiceName } from './cardColors';
import styles from './CreditCards.module.css';

const load = async () => {
  const [cards, accounts] = await Promise.all([creditCardsApi.list({ status: 'all' }), accountsApi.list({ status: 'active' })]);
  return { ...cards, accounts: accounts.items };
};

export default function CreditCards() {
  const toast = useToast();
  const navigate = useNavigate();
  const { data, loading, reload } = useResource(load, { items: [], totals: null, accounts: [] });
  const [creating, setCreating] = useState(false);

  const save = useCallback(
    async (payload) => {
      const card = await creditCardsApi.create(payload);
      toast.success(`${card.name} cadastrado.`);
      setCreating(false);
      reload();
    },
    [reload, toast],
  );

  const active = data.items.filter((c) => c.status === 'active');
  const inactive = data.items.filter((c) => c.status !== 'active');

  return (
    <div className={styles.page}>
      <PageHeader
        title="Cartões"
        subtitle="Limites, faturas e compras parceladas."
        actions={
          data.items.length > 0 && (
            <Button icon={Plus} onClick={() => setCreating(true)} disabled={!data.accounts.length}>
              Novo cartão
            </Button>
          )
        }
      />

      {!loading && data.items.length === 0 && (
        <EmptyState
          icon={CreditCard}
          title="Nenhum cartão ainda"
          text={
            data.accounts.length
              ? 'Cadastre seu cartão com o limite e os dias de fechamento e vencimento. As compras parceladas se dividem sozinhas nas faturas.'
              : 'Primeiro cadastre uma conta: é dela que sai o pagamento da fatura.'
          }
          action={
            data.accounts.length ? (
              <Button icon={Plus} onClick={() => setCreating(true)}>
                Cadastrar cartão
              </Button>
            ) : (
              <Button to="/app/contas">Ir para Contas</Button>
            )
          }
        />
      )}

      {data.totals && active.length > 0 && (
        <section className={styles.totals}>
          <div>
            <p className={styles.totalLabel}>Faturas atuais</p>
            <Money value={data.totals.currentInvoices} size="lg" tone="despesa" />
          </div>
          <div>
            <p className={styles.totalLabel}>Limite disponível</p>
            <Money value={data.totals.availableLimit} size="lg" />
          </div>
          <div>
            <p className={styles.totalLabel}>Limite total</p>
            <b className={`${styles.totalValue} num`}>{formatMoney(data.totals.creditLimit)}</b>
            <p className={`${styles.totalNote} num`}>{formatMoney(data.totals.usedLimit)} usados</p>
          </div>
        </section>
      )}

      <section className={styles.grid}>
        {active.map((card, i) => (
          <article key={card.id} className={styles.cardItem} style={{ '--i': i }}>
            <CardFace card={card} onClick={() => navigate(`/app/cartoes/${card.id}`)} />
            <button type="button" className={styles.current} onClick={() => navigate(`/app/cartoes/${card.id}`)}>
              <span>
                Fatura de {invoiceName(card.currentInvoice).split(' de ')[0]}
                <small>vence {formatDay(card.currentInvoice.dueDate)}</small>
              </span>
              <b className="num">{formatMoney(card.currentInvoice.total)}</b>
              <StatusTag status={card.currentInvoice.status} label={INVOICE_STATUS[card.currentInvoice.status]} />
            </button>
          </article>
        ))}
      </section>

      {inactive.length > 0 && (
        <section className={styles.inactive}>
          <h2>Desativados</h2>
          <div className={styles.grid}>
            {inactive.map((card) => (
              <CardFace key={card.id} card={card} size="sm" onClick={() => navigate(`/app/cartoes/${card.id}`)} />
            ))}
          </div>
        </section>
      )}

      {creating && <CardForm accounts={data.accounts} onClose={() => setCreating(false)} onSave={save} />}
    </div>
  );
}
