import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Pencil, Plus, Power, Receipt } from 'lucide-react';
import Button from '../../components/Button/Button';
import Money from '../../components/Money/Money';
import CategoryIcon from '../../components/CategoryIcon/CategoryIcon';
import StatusTag from '../../components/StatusTag/StatusTag';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import PageLoader from '../../components/PageLoader/PageLoader';
import { useToast } from '../../components/Toast/toastContext';
import { useResource } from '../../hooks/useResource/useResource';
import { creditCardsApi, INVOICE_STATUS } from '../../services/credit-cards/creditCards';
import { accountsApi } from '../../services/accounts/accounts';
import { categoriesApi } from '../../services/categories/categories';
import { parseApiError } from '../../services/api/api';
import { formatDate, formatDay, formatMoney } from '../../utils/format/format';
import CardFace from './CardFace';
import CardForm from './CardForm';
import PurchaseForm from './PurchaseForm';
import PayInvoiceDialog from './PayInvoiceDialog';
import { invoiceName, invoiceShort } from './cardColors';
import styles from './CreditCards.module.css';

export default function CardDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const loadCard = useCallback(async () => {
    const [card, invoices, accounts, categories, purchases] = await Promise.all([
      creditCardsApi.get(id),
      creditCardsApi.invoices(id),
      accountsApi.list({ status: 'active' }),
      categoriesApi.list({ type: 'expense', status: 'active' }),
      creditCardsApi.purchases({ creditCardId: id, limit: 50 }),
    ]);
    // Da mais antiga para a mais nova, como uma linha do tempo
    return { card, invoices: [...invoices].reverse(), accounts: accounts.items, categories, purchases: purchases.items };
  }, [id]);

  const { data, loading, error, reload } = useResource(loadCard, null);
  const [selectedId, setSelectedId] = useState(null);
  const [modal, setModal] = useState(null); // 'edit' | 'purchase' | 'pay' | 'deactivate' | { cancel: compra }
  const [busy, setBusy] = useState(false);
  const stripRef = useRef(null);

  // Começa pela fatura atual (a do mês do fechamento de hoje)
  const invoices = useMemo(() => data?.invoices || [], [data]);
  const current = data?.card.currentInvoice;
  const defaultId = invoices.find((i) => current && i.referenceYear === current.referenceYear && i.referenceMonth === current.referenceMonth)?.id || invoices[invoices.length - 1]?.id;
  const activeId = selectedId && invoices.some((i) => i.id === selectedId) ? selectedId : defaultId;

  const invoiceLoader = useCallback(() => (activeId ? creditCardsApi.invoice(activeId) : Promise.resolve(null)), [activeId]);
  const { data: invoice, reload: reloadInvoice } = useResource(invoiceLoader, null);

  useEffect(() => {
    stripRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [activeId]);

  if (loading && !data) return <PageLoader inline />;
  if (error && !data) {
    return (
      <div className={styles.page}>
        <p className={styles.formError}>{error}</p>
        <Button to="/app/cartoes" variant="secondary" icon={ArrowLeft}>
          Voltar para Cartões
        </Button>
      </div>
    );
  }

  const { card } = data;
  const refresh = async () => {
    await reload();
    await reloadInvoice();
  };

  const run = async (action, message) => {
    setBusy(true);
    try {
      const result = await action();
      toast.success(typeof message === 'function' ? message(result) : message);
      setModal(null);
      await refresh();
    } catch (err) {
      toast.error(parseApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.page}>
      <Link to="/app/cartoes" className={styles.back}>
        <ArrowLeft size={16} strokeWidth={1.8} /> Cartões
      </Link>

      <section className={styles.hero}>
        <CardFace card={card} size="lg" />
        <div className={styles.heroInfo}>
          <div className={styles.heroTitle}>
            <h1>{card.name}</h1>
            {card.status === 'inactive' && <StatusTag status="inactive" label="Desativado" />}
          </div>
          <dl className={styles.limits}>
            <div>
              <dt>Disponível</dt>
              <dd>
                <Money value={card.availableLimit} size="lg" />
              </dd>
            </div>
            <div>
              <dt>Usado</dt>
              <dd className="num">{formatMoney(card.usedLimit)}</dd>
            </div>
            <div>
              <dt>Limite</dt>
              <dd className="num">{formatMoney(card.creditLimit)}</dd>
            </div>
            <div>
              <dt>Paga com</dt>
              <dd>{card.account?.name}</dd>
            </div>
          </dl>
          <div className={styles.heroActions}>
            {card.status === 'active' && (
              <Button icon={Plus} onClick={() => setModal('purchase')}>
                Nova compra
              </Button>
            )}
            <Button variant="secondary" icon={Pencil} onClick={() => setModal('edit')}>
              Editar
            </Button>
            {card.status === 'active' ? (
              <Button variant="ghost" icon={Power} onClick={() => setModal('deactivate')}>
                Desativar
              </Button>
            ) : (
              <Button variant="ghost" icon={Power} onClick={() => run(() => creditCardsApi.update(card.id, { status: 'active' }), 'Cartão reativado.')}>
                Reativar
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className={styles.invoices}>
        <div className={styles.sectionHead}>
          <h2>Faturas</h2>
          <p>
            Fecha dia {card.closingDay} · vence dia {card.dueDay}
          </p>
        </div>

        {invoices.length === 0 ? (
          <p className={styles.muted}>Nenhuma compra ainda. A primeira compra cria a fatura do mês.</p>
        ) : (
          <>
            <div className={styles.strip} ref={stripRef} role="tablist" aria-label="Faturas">
              {invoices.map((inv) => (
                <button
                  key={inv.id}
                  role="tab"
                  aria-selected={inv.id === activeId}
                  className={`${styles.tab} ${styles[`tab_${inv.status}`]}`}
                  onClick={() => setSelectedId(inv.id)}
                >
                  <span>{invoiceShort(inv)}</span>
                  <b className="num">{formatMoney(inv.total)}</b>
                </button>
              ))}
            </div>

            {invoice && (
              <article className={styles.invoice} key={invoice.id}>
                <header className={styles.invoiceHead}>
                  <div>
                    <span className={styles.k}>Fatura de {invoiceName(invoice)}</span>
                    <Money value={invoice.total} size="lg" tone={invoice.status === 'overdue' ? 'despesa' : undefined} />
                    <p className={styles.muted}>
                      Fecha {formatDate(invoice.closingDate)} · vence {formatDate(invoice.dueDate)}
                      {invoice.paidAt && ` · paga em ${formatDate(invoice.paidAt)}`}
                    </p>
                  </div>
                  <div className={styles.invoiceSide}>
                    <StatusTag status={invoice.status} label={INVOICE_STATUS[invoice.status]} />
                    {invoice.status !== 'paid' && invoice.total > 0 && (
                      <Button icon={Receipt} onClick={() => setModal('pay')}>
                        Pagar fatura
                      </Button>
                    )}
                  </div>
                </header>

                <ul className={styles.items}>
                  {invoice.items.map((item) => (
                    <li key={item.id} className={item.status === 'canceled' ? styles.itemOff : ''}>
                      <CategoryIcon icon={item.category?.icon} color={item.category?.color} size="sm" />
                      <span className={styles.itemDesc}>
                        <strong>{item.description}</strong>
                        <small>
                          {formatDay(item.purchaseDate)} · {item.category?.name}
                          {item.installmentsCount > 1 && ` · parcela ${item.installmentNumber} de ${item.installmentsCount}`}
                          {item.status === 'canceled' && ' · cancelada'}
                        </small>
                      </span>
                      <b className="num">{formatMoney(item.amount)}</b>
                    </li>
                  ))}
                </ul>
              </article>
            )}
          </>
        )}
      </section>

      {data.purchases.length > 0 && (
        <section className={styles.purchases}>
          <div className={styles.sectionHead}>
            <h2>Compras</h2>
            <p>Cancelar devolve ao limite as parcelas que ainda não foram pagas.</p>
          </div>
          <ul className={styles.items}>
            {data.purchases.map((p) => (
              <li key={p.id} className={p.status === 'canceled' ? styles.itemOff : ''}>
                <CategoryIcon icon={p.category?.icon} color={p.category?.color} size="sm" />
                <span className={styles.itemDesc}>
                  <strong>{p.description}</strong>
                  <small>
                    {formatDay(p.purchaseDate)} · {p.installmentsCount > 1 ? `${p.installmentsCount}x de ${formatMoney(p.totalAmount / p.installmentsCount)}` : 'à vista'}
                    {p.status === 'canceled' && ' · cancelada'}
                  </small>
                </span>
                <b className="num">{formatMoney(p.totalAmount)}</b>
                {p.status === 'active' && (
                  <button className={styles.iconBtn} onClick={() => setModal({ cancel: p })} aria-label={`Cancelar ${p.description}`} title="Cancelar compra">
                    <Ban size={16} strokeWidth={1.7} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {modal === 'edit' && (
        <CardForm
          card={card}
          accounts={data.accounts}
          onClose={() => setModal(null)}
          onSave={async (payload) => {
            await creditCardsApi.update(card.id, payload);
            toast.success('Cartão atualizado.');
            setModal(null);
            refresh();
          }}
        />
      )}
      {modal === 'purchase' && (
        <PurchaseForm
          card={card}
          categories={data.categories}
          onClose={() => setModal(null)}
          onSave={async (payload) => {
            const purchase = await creditCardsApi.createPurchase(payload);
            toast.success(purchase.installmentsCount > 1 ? `Compra dividida em ${purchase.installmentsCount} parcelas.` : 'Compra registrada.');
            setModal(null);
            refresh();
          }}
        />
      )}
      {modal === 'pay' && invoice && (
        <PayInvoiceDialog
          invoice={invoice}
          card={card}
          accounts={data.accounts}
          onClose={() => setModal(null)}
          onConfirm={async (body) => {
            await creditCardsApi.payInvoice(invoice.id, body);
            toast.success('Fatura paga.');
            setModal(null);
            refresh();
          }}
        />
      )}
      <ConfirmDialog
        open={modal === 'deactivate'}
        title="Desativar cartão?"
        message="O cartão sai da lista e não aceita compras novas. O histórico e as faturas continuam guardados."
        confirmLabel="Desativar"
        loading={busy}
        onClose={() => setModal(null)}
        onConfirm={() =>
          run(
            () => creditCardsApi.remove(card.id),
            (r) => {
              if (r.action === 'deleted') navigate('/app/cartoes', { replace: true });
              return r.message;
            },
          )
        }
      />
      <ConfirmDialog
        open={Boolean(modal?.cancel)}
        title="Cancelar compra?"
        message={modal?.cancel ? `“${modal.cancel.description}”: as parcelas ainda não pagas saem das faturas e o valor volta ao limite. As já pagas continuam no histórico.` : ''}
        confirmLabel="Cancelar compra"
        loading={busy}
        onClose={() => setModal(null)}
        onConfirm={() => run(() => creditCardsApi.cancelPurchase(modal.cancel.id), (r) => r.message)}
      />
    </div>
  );
}
