const { Op, fn, col } = require('sequelize');
const {
  sequelize,
  CreditCard,
  Invoice,
  Purchase,
  Installment,
  Transaction,
  FinancialMovement,
  Account,
  Category,
} = require('../../database');
const AppError = require('../../utils/AppError');
const { findOwned } = require('../../utils/ownership');
const { toCents, fromCents, centsToNumber } = require('../../utils/money');
const { today, shiftMonth, dateFor, parts, pad } = require('../../utils/dates');
const { visibleTo } = require('../categories/categories.service');

const fieldError = (field, message, status = 422) => new AppError(message, status, 'VALIDATION_ERROR', [{ field, message }]);
const monthLabel = (invoice) => `${pad(invoice.referenceMonth)}/${invoice.referenceYear}`;

/* ---------- Datas da fatura ---------- */

/**
 * RN047 e RN048: a compra entra na fatura que fecha no mês dela se for feita
 * até o dia do fechamento; depois disso, vai para a fatura do mês seguinte.
 */
const referenceFor = (card, purchaseDate) => {
  const { year, month, day } = parts(purchaseDate);
  const closing = parts(dateFor(year, month, card.closingDay)).day;
  return day <= closing ? { year, month } : shiftMonth(year, month, 1);
};

// O vencimento cai no mesmo mês do fechamento quando o dia é maior; senão, no mês seguinte
const datesFor = (card, { year, month }) => {
  const due = card.dueDay > card.closingDay ? { year, month } : shiftMonth(year, month, 1);
  return {
    closingDate: dateFor(year, month, card.closingDay),
    dueDate: dateFor(due.year, due.month, card.dueDay),
  };
};

const findOrCreateInvoice = async (card, reference, transaction) => {
  const where = { creditCardId: card.id, referenceYear: reference.year, referenceMonth: reference.month };
  const existing = await Invoice.findOne({ where, transaction, lock: transaction.LOCK.UPDATE });
  if (existing) return existing;
  return Invoice.create({ ...where, userId: card.userId, ...datesFor(card, reference) }, { transaction });
};

/* ---------- Totais ---------- */

const ACTIVE_INSTALLMENT = { status: { [Op.ne]: 'canceled' } };

/** RN049: limite comprometido = parcelas ainda não pagas (de faturas abertas). */
const committedByCard = async (userId) => {
  const rows = await Installment.findAll({
    attributes: [[col('purchase.credit_card_id'), 'cardId'], [fn('SUM', col('Installment.amount')), 'total']],
    include: [{ model: Purchase, as: 'purchase', attributes: [], where: { userId } }],
    where: { status: 'pending' },
    group: [col('purchase.credit_card_id')],
    raw: true,
  });
  return new Map(rows.map((r) => [r.cardId, toCents(r.total)]));
};

const totalsByInvoice = async (invoiceIds) => {
  if (!invoiceIds.length) return new Map();
  const rows = await Installment.findAll({
    attributes: ['invoiceId', [fn('SUM', col('amount')), 'total'], [fn('COUNT', col('id')), 'count']],
    where: { invoiceId: invoiceIds, ...ACTIVE_INSTALLMENT },
    group: ['invoiceId'],
    raw: true,
  });
  return new Map(rows.map((r) => [r.invoiceId, { total: toCents(r.total), count: Number(r.count) }]));
};

/** aberta → fechada (passou do fechamento) → vencida (passou do vencimento sem pagar) */
const invoiceStatus = (invoice, totalCents, ref = today()) => {
  if (invoice.status === 'paid') return 'paid';
  if (ref <= invoice.closingDate) return 'open';
  if (ref > invoice.dueDate && totalCents > 0) return 'overdue';
  return 'closed';
};

const serializeInvoice = (invoice, totals = { total: 0, count: 0 }) => ({
  id: invoice.id,
  creditCardId: invoice.creditCardId,
  referenceMonth: invoice.referenceMonth,
  referenceYear: invoice.referenceYear,
  closingDate: invoice.closingDate,
  dueDate: invoice.dueDate,
  total: centsToNumber(invoice.status === 'paid' ? toCents(invoice.paidAmount) : totals.total),
  itemsCount: totals.count,
  status: invoiceStatus(invoice, totals.total),
  paidAt: invoice.paidAt,
});

const serializeCard = (card, committedCents = 0, currentInvoice = null) => {
  const limit = toCents(card.creditLimit);
  return {
    id: card.id,
    name: card.name,
    institution: card.institution,
    color: card.color,
    creditLimit: centsToNumber(limit),
    usedLimit: centsToNumber(committedCents),
    availableLimit: centsToNumber(limit - committedCents),
    closingDay: card.closingDay,
    dueDay: card.dueDay,
    status: card.status,
    account: card.account ? { id: card.account.id, name: card.account.name } : { id: card.accountId },
    currentInvoice,
    createdAt: card.createdAt,
  };
};

/* ---------- Cartões ---------- */

const ensureAccount = async (userId, accountId, transaction) => {
  const account = await Account.findOne({ where: { id: accountId, userId }, transaction });
  if (!account) throw fieldError('accountId', 'Conta não encontrada.');
  if (account.status !== 'active') throw fieldError('accountId', 'Esta conta está desativada.');
  return account;
};

const currentInvoiceFor = async (card) => {
  const reference = referenceFor(card, today());
  const invoice = await Invoice.findOne({
    where: { creditCardId: card.id, referenceYear: reference.year, referenceMonth: reference.month },
  });
  if (invoice) {
    const totals = await totalsByInvoice([invoice.id]);
    return serializeInvoice(invoice, totals.get(invoice.id));
  }
  // Fatura que ainda não teve compra: mostra as datas, com total zero
  return {
    id: null,
    creditCardId: card.id,
    referenceMonth: reference.month,
    referenceYear: reference.year,
    ...datesFor(card, reference),
    total: 0,
    itemsCount: 0,
    status: 'open',
    paidAt: null,
  };
};

const list = async (userId, { status }) => {
  const where = { userId };
  if (status !== 'all') where.status = status;

  const [cards, committed] = await Promise.all([
    CreditCard.findAll({
      where,
      include: [{ model: Account, as: 'account', attributes: ['id', 'name'] }],
      order: [['status', 'ASC'], ['createdAt', 'ASC']],
    }),
    committedByCard(userId),
  ]);

  const items = await Promise.all(
    cards.map(async (card) => serializeCard(card, committed.get(card.id) || 0, await currentInvoiceFor(card))),
  );

  const active = items.filter((card) => card.status === 'active');
  const sum = (key) => centsToNumber(active.reduce((acc, card) => acc + toCents(card[key]), 0));

  return {
    items,
    totals: {
      creditLimit: sum('creditLimit'),
      usedLimit: sum('usedLimit'),
      availableLimit: sum('availableLimit'),
      currentInvoices: centsToNumber(active.reduce((acc, card) => acc + toCents(card.currentInvoice.total), 0)),
    },
  };
};

const get = async (userId, id) => {
  const card = await findOwned(CreditCard, id, userId, {
    include: [{ model: Account, as: 'account', attributes: ['id', 'name'] }],
    notFoundMessage: 'Cartão não encontrado.',
  });
  const committed = await committedByCard(userId);
  return serializeCard(card, committed.get(card.id) || 0, await currentInvoiceFor(card));
};

const create = async (userId, data) => {
  await ensureAccount(userId, data.accountId);
  const card = await CreditCard.create({ ...data, userId });
  return get(userId, card.id);
};

const update = async (userId, id, data) => {
  const card = await findOwned(CreditCard, id, userId, { notFoundMessage: 'Cartão não encontrado.' });
  if (data.accountId && data.accountId !== card.accountId) await ensureAccount(userId, data.accountId);

  // RN049: não dá para baixar o limite abaixo do que já está comprometido
  if (data.creditLimit) {
    const committed = (await committedByCard(userId)).get(card.id) || 0;
    if (toCents(data.creditLimit) < committed) {
      throw fieldError('creditLimit', `O limite não pode ficar abaixo do valor já usado (${centsToNumber(committed).toFixed(2).replace('.', ',')}).`);
    }
  }

  // Mudar fechamento ou vencimento vale para as próximas faturas; as que já existem mantêm as datas
  await card.update(data);
  return get(userId, id);
};

// Cartão com compras é desativado (mantém o histórico); sem compras, é excluído
const remove = async (userId, id) => {
  const card = await findOwned(CreditCard, id, userId, { notFoundMessage: 'Cartão não encontrado.' });
  const purchases = await Purchase.count({ where: { creditCardId: id } });

  if (purchases > 0) {
    await card.update({ status: 'inactive' });
    return { action: 'deactivated', message: 'O cartão tem compras registradas, então foi desativado em vez de excluído.' };
  }

  await Invoice.destroy({ where: { creditCardId: id } });
  await card.destroy();
  return { action: 'deleted', message: 'Cartão excluído.' };
};

/* ---------- Faturas ---------- */

const listInvoices = async (userId, cardId) => {
  const card = await findOwned(CreditCard, cardId, userId, { notFoundMessage: 'Cartão não encontrado.' });
  const invoices = await Invoice.findAll({
    where: { creditCardId: card.id },
    order: [['referenceYear', 'DESC'], ['referenceMonth', 'DESC']],
  });
  const totals = await totalsByInvoice(invoices.map((i) => i.id));
  return invoices.map((invoice) => serializeInvoice(invoice, totals.get(invoice.id)));
};

const getInvoice = async (userId, id) => {
  const invoice = await findOwned(Invoice, id, userId, {
    include: [{ model: CreditCard, as: 'creditCard', attributes: ['id', 'name', 'color', 'accountId'] }],
    notFoundMessage: 'Fatura não encontrada.',
  });

  const installments = await Installment.findAll({
    where: { invoiceId: id },
    include: [
      {
        model: Purchase,
        as: 'purchase',
        attributes: ['id', 'description', 'purchaseDate', 'installmentsCount', 'totalAmount', 'status'],
        include: [{ model: Category, as: 'category', attributes: ['id', 'name', 'color', 'icon'] }],
      },
    ],
    order: [[{ model: Purchase, as: 'purchase' }, 'purchaseDate', 'ASC'], ['installmentNumber', 'ASC']],
  });

  const active = installments.filter((i) => i.status !== 'canceled');
  const totalCents = active.reduce((acc, i) => acc + toCents(i.amount), 0);

  return {
    ...serializeInvoice(invoice, { total: totalCents, count: active.length }),
    creditCard: { id: invoice.creditCard.id, name: invoice.creditCard.name, color: invoice.creditCard.color, accountId: invoice.creditCard.accountId },
    items: installments.map((i) => ({
      id: i.id,
      purchaseId: i.purchaseId,
      description: i.purchase.description,
      purchaseDate: i.purchase.purchaseDate,
      installmentNumber: i.installmentNumber,
      installmentsCount: i.purchase.installmentsCount,
      amount: centsToNumber(toCents(i.amount)),
      status: i.status,
      category: i.purchase.category
        ? { id: i.purchase.category.id, name: i.purchase.category.name, color: i.purchase.category.color, icon: i.purchase.category.icon }
        : null,
    })),
  };
};

/**
 * RN050: pagar a fatura gera UMA saída na conta escolhida.
 * RN051: as parcelas viram "pagas" sem gerar movimentação própria,
 * então cada compra conta uma vez nos relatórios (pela categoria dela)
 * e o dinheiro sai uma vez do saldo (pela fatura).
 */
const payInvoice = async (userId, id, { paymentDate, accountId }) => {
  await sequelize.transaction(async (transaction) => {
    const invoice = await Invoice.findOne({ where: { id, userId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!invoice) throw AppError.notFound('Fatura não encontrada.');
    if (invoice.status === 'paid') throw AppError.conflict('Esta fatura já foi paga.', 'INVOICE_PAID');

    const card = await CreditCard.findByPk(invoice.creditCardId, { transaction });
    const account = await ensureAccount(userId, accountId || card.accountId, transaction);

    const installments = await Installment.findAll({
      where: { invoiceId: id, status: 'pending' },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const totalCents = installments.reduce((acc, i) => acc + toCents(i.amount), 0);
    if (totalCents <= 0) throw AppError.conflict('Esta fatura não tem valor a pagar.', 'INVOICE_EMPTY');

    const paidOn = paymentDate || today();

    await Installment.update({ status: 'paid' }, { where: { id: installments.map((i) => i.id) }, transaction });
    await Transaction.update(
      { status: 'paid', paymentDate: paidOn, accountId: account.id },
      { where: { id: installments.map((i) => i.transactionId).filter(Boolean) }, transaction },
    );

    await FinancialMovement.create(
      {
        userId,
        accountId: account.id,
        invoiceId: invoice.id,
        type: 'out',
        amount: fromCents(totalCents),
        movementDate: paidOn,
        description: `Fatura ${card.name} ${monthLabel(invoice)}`,
      },
      { transaction },
    );

    await invoice.update(
      { status: 'paid', paidAt: paidOn, paidAmount: fromCents(totalCents), paidAccountId: account.id },
      { transaction },
    );
  });

  return getInvoice(userId, id);
};

/* ---------- Compras parceladas ---------- */

/** RN054: divide em centavos; os centavos que sobram vão nas primeiras parcelas (100 em 3x = 33,34 + 33,33 + 33,33). */
const splitInstallments = (totalCents, count) => {
  const base = Math.floor(totalCents / count);
  const remainder = totalCents - base * count;
  return Array.from({ length: count }, (_, index) => base + (index < remainder ? 1 : 0));
};

const serializePurchase = (purchase) => ({
  id: purchase.id,
  creditCardId: purchase.creditCardId,
  description: purchase.description,
  totalAmount: centsToNumber(toCents(purchase.totalAmount)),
  purchaseDate: purchase.purchaseDate,
  installmentsCount: purchase.installmentsCount,
  status: purchase.status,
  category: purchase.category
    ? { id: purchase.category.id, name: purchase.category.name, color: purchase.category.color, icon: purchase.category.icon }
    : null,
  creditCard: purchase.creditCard ? { id: purchase.creditCard.id, name: purchase.creditCard.name, color: purchase.creditCard.color } : null,
  createdAt: purchase.createdAt,
});

const purchaseInclude = [
  { model: Category, as: 'category', attributes: ['id', 'name', 'color', 'icon'] },
  { model: CreditCard, as: 'creditCard', attributes: ['id', 'name', 'color'] },
];

const listPurchases = async (userId, { creditCardId, status, page, limit }) => {
  const where = { userId };
  if (creditCardId) where.creditCardId = creditCardId;
  if (status !== 'all') where.status = status;

  const { rows, count } = await Purchase.findAndCountAll({
    where,
    include: purchaseInclude,
    order: [['purchaseDate', 'DESC'], ['createdAt', 'DESC']],
    limit,
    offset: (page - 1) * limit,
    distinct: true,
  });

  return { items: rows.map(serializePurchase), page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) };
};

const getPurchase = async (userId, id) =>
  serializePurchase(await findOwned(Purchase, id, userId, { include: purchaseInclude, notFoundMessage: 'Compra não encontrada.' }));

// RN056: todas as parcelas da compra, com a fatura de cada uma
const listInstallments = async (userId, purchaseId) => {
  await findOwned(Purchase, purchaseId, userId, { notFoundMessage: 'Compra não encontrada.' });
  const rows = await Installment.findAll({
    where: { purchaseId },
    include: [{ model: Invoice, as: 'invoice', attributes: ['id', 'referenceMonth', 'referenceYear', 'dueDate', 'status'] }],
    order: [['installmentNumber', 'ASC']],
  });

  return rows.map((i) => ({
    id: i.id,
    installmentNumber: i.installmentNumber,
    amount: centsToNumber(toCents(i.amount)),
    dueDate: i.dueDate,
    status: i.status,
    invoice: { id: i.invoice.id, referenceMonth: i.invoice.referenceMonth, referenceYear: i.invoice.referenceYear },
  }));
};

const createPurchase = async (userId, data) => {
  const card = await findOwned(CreditCard, data.creditCardId, userId, { notFoundMessage: 'Cartão não encontrado.' });
  if (card.status !== 'active') throw fieldError('creditCardId', 'Este cartão está desativado.');

  const category = await Category.findOne({ where: { id: data.categoryId, ...visibleTo(userId) } });
  if (!category) throw fieldError('categoryId', 'Categoria não encontrada.');
  if (category.type !== 'expense') throw fieldError('categoryId', 'Escolha uma categoria de despesa.');
  if (category.status !== 'active') throw fieldError('categoryId', 'Esta categoria está desativada.');

  const totalCents = toCents(data.totalAmount);
  const amounts = splitInstallments(totalCents, data.installmentsCount);

  const created = await sequelize.transaction(async (transaction) => {
    // Trava o cartão: duas compras ao mesmo tempo não passam juntas do limite
    await CreditCard.findByPk(card.id, { transaction, lock: transaction.LOCK.UPDATE });
    const committed = (await committedByCard(userId)).get(card.id) || 0;
    const available = toCents(card.creditLimit) - committed;
    if (totalCents > available) {
      throw fieldError('totalAmount', `Limite insuficiente. Disponível neste cartão: R$ ${centsToNumber(available).toFixed(2).replace('.', ',')}.`);
    }

    const purchase = await Purchase.create(
      {
        userId,
        creditCardId: card.id,
        categoryId: category.id,
        description: data.description,
        totalAmount: fromCents(totalCents),
        purchaseDate: data.purchaseDate,
        installmentsCount: data.installmentsCount,
      },
      { transaction },
    );

    const first = referenceFor(card, data.purchaseDate);

    for (let index = 0; index < amounts.length; index += 1) {
      const reference = shiftMonth(first.year, first.month, index);
      // RN055: cada parcela vai para a fatura do seu mês
      const invoice = await findOrCreateInvoice(card, reference, transaction);
      if (invoice.status === 'paid') {
        throw AppError.conflict(
          `A fatura de ${monthLabel(invoice)} deste cartão já foi paga. Lance a compra com uma data que caia na próxima fatura.`,
          'INVOICE_PAID',
        );
      }

      const number = index + 1;
      const label = amounts.length > 1 ? `${data.description} (${number}/${amounts.length})` : data.description;

      // A parcela também vira uma despesa pendente: entra nos relatórios e no orçamento pela categoria
      const expense = await Transaction.create(
        {
          userId,
          accountId: card.accountId,
          categoryId: category.id,
          creditCardId: card.id,
          type: 'expense',
          description: label,
          amount: fromCents(amounts[index]),
          competenceDate: invoice.closingDate,
          dueDate: invoice.dueDate,
          status: 'pending',
        },
        { transaction },
      );

      await Installment.create(
        {
          purchaseId: purchase.id,
          invoiceId: invoice.id,
          transactionId: expense.id,
          installmentNumber: number,
          amount: fromCents(amounts[index]),
          dueDate: invoice.dueDate,
        },
        { transaction },
      );
    }

    return purchase;
  });

  return getPurchase(userId, created.id);
};

/**
 * RN057: cancelar a compra cancela as parcelas que ainda não foram pagas
 * e devolve esse valor ao limite. Parcelas de faturas já pagas ficam como estão.
 */
const cancelPurchase = async (userId, id) => {
  const result = await sequelize.transaction(async (transaction) => {
    const purchase = await Purchase.findOne({ where: { id, userId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!purchase) throw AppError.notFound('Compra não encontrada.');
    if (purchase.status === 'canceled') throw AppError.conflict('Esta compra já foi cancelada.', 'PURCHASE_CANCELED');

    const pending = await Installment.findAll({ where: { purchaseId: id, status: 'pending' }, transaction, lock: transaction.LOCK.UPDATE });
    if (!pending.length) {
      throw AppError.conflict('Todas as parcelas desta compra já foram pagas nas faturas. Não há o que cancelar.', 'PURCHASE_PAID');
    }

    await Installment.update({ status: 'canceled' }, { where: { id: pending.map((i) => i.id) }, transaction });
    await Transaction.update({ status: 'canceled' }, { where: { id: pending.map((i) => i.transactionId).filter(Boolean) }, transaction });
    await purchase.update({ status: 'canceled' }, { transaction });

    return pending.length;
  });

  return {
    ...(await getPurchase(userId, id)),
    canceledInstallments: result,
    message: result === 1 ? '1 parcela foi cancelada e o valor voltou ao limite.' : `${result} parcelas foram canceladas e o valor voltou ao limite.`,
  };
};

/** Faturas a vencer até a data informada (usado pelo painel e pelos lembretes). */
const upcomingInvoices = async (userId, until) => {
  const invoices = await Invoice.findAll({
    where: { userId, status: 'open', dueDate: { [Op.lte]: until } },
    include: [{ model: CreditCard, as: 'creditCard', attributes: ['id', 'name', 'color'] }],
    order: [['dueDate', 'ASC']],
  });
  const totals = await totalsByInvoice(invoices.map((i) => i.id));
  return invoices
    .map((invoice) => ({ ...serializeInvoice(invoice, totals.get(invoice.id)), creditCard: { id: invoice.creditCard.id, name: invoice.creditCard.name, color: invoice.creditCard.color } }))
    .filter((invoice) => invoice.total > 0);
};

module.exports = {
  list,
  get,
  create,
  update,
  remove,
  listInvoices,
  getInvoice,
  payInvoice,
  listPurchases,
  getPurchase,
  listInstallments,
  createPurchase,
  cancelPurchase,
  upcomingInvoices,
  splitInstallments,
  referenceFor,
};
