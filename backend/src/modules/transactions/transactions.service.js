const { Op, fn, col, literal } = require('sequelize');
const { sequelize, Transaction, Account, Category, FinancialMovement, CreditCard } = require('../../database');
const AppError = require('../../utils/AppError');
const { findOwned } = require('../../utils/ownership');
const { toCents, centsToNumber } = require('../../utils/money');
const { today } = require('../../utils/dates');
const { visibleTo } = require('../categories/categories.service');

const SETTLED = { income: 'received', expense: 'paid' };
const MOVEMENT = { income: 'in', expense: 'out' };
const OPPOSITE = { in: 'out', out: 'in' };

const include = [
  { model: Account, as: 'account', attributes: ['id', 'name', 'type', 'status'] },
  { model: Category, as: 'category', attributes: ['id', 'name', 'type', 'color', 'icon'] },
  { model: CreditCard, as: 'creditCard', attributes: ['id', 'name', 'color'] },
];

// RN037: "vencida" é calculada aqui, nunca gravada no banco
const displayStatus = (t, ref = today()) =>
  t.status === 'pending' && t.dueDate && t.dueDate < ref ? 'overdue' : t.status;

const serialize = (t) => ({
  id: t.id,
  type: t.type,
  description: t.description,
  amount: centsToNumber(toCents(t.amount)),
  competenceDate: t.competenceDate,
  dueDate: t.dueDate,
  paymentDate: t.paymentDate,
  status: t.status,
  displayStatus: displayStatus(t),
  notes: t.notes,
  account: t.account ? { id: t.account.id, name: t.account.name, type: t.account.type } : null,
  category: t.category
    ? { id: t.category.id, name: t.category.name, color: t.category.color, icon: t.category.icon }
    : null,
  creditCard: t.creditCard ? { id: t.creditCard.id, name: t.creditCard.name, color: t.creditCard.color } : null,
  recurrenceId: t.recurrenceId || null,
  createdAt: t.createdAt,
});

// RN051: parcela de cartão só muda pela fatura ou cancelando a compra
const ensureNotCardInstallment = (t) => {
  if (t.creditCardId) {
    throw AppError.conflict(
      'Esta despesa é uma parcela de compra no cartão. Ela é paga junto com a fatura, e para desfazer é preciso cancelar a compra em Cartões.',
      'CARD_INSTALLMENT',
    );
  }
};

/* ---------- Verificações de vínculo ---------- */

const ensureAccount = async (userId, accountId, options = {}) => {
  const account = await Account.findOne({ where: { id: accountId, userId }, ...options });
  if (!account) throw new AppError('Conta não encontrada.', 422, 'VALIDATION_ERROR', [{ field: 'accountId', message: 'Conta não encontrada.' }]);
  if (account.status !== 'active') {
    throw new AppError('Esta conta está desativada.', 422, 'VALIDATION_ERROR', [{ field: 'accountId', message: 'Conta desativada.' }]);
  }
  return account;
};

const ensureCategory = async (userId, categoryId, type, options = {}) => {
  const category = await Category.findOne({ where: { id: categoryId, ...visibleTo(userId) }, ...options });
  const fail = (message) => new AppError(message, 422, 'VALIDATION_ERROR', [{ field: 'categoryId', message }]);

  if (!category) throw fail('Categoria não encontrada.');
  // RN025 e RN033: categoria do mesmo tipo do lançamento
  if (category.type !== type) {
    throw fail(type === 'income' ? 'Escolha uma categoria de receita.' : 'Escolha uma categoria de despesa.');
  }
  // RN022: categoria desativada não entra em novos lançamentos
  if (category.status !== 'active') throw fail('Esta categoria está desativada.');
  return category;
};

/* ---------- Movimentações ---------- */

// RN028, RN029, RN035: o dinheiro só se move quando o lançamento é pago ou recebido
const createSettlementMovement = (t, transaction) =>
  FinancialMovement.create(
    {
      userId: t.userId,
      accountId: t.accountId,
      transactionId: t.id,
      type: MOVEMENT[t.type],
      amount: t.amount,
      movementDate: t.paymentDate,
      description: t.description,
    },
    { transaction },
  );

// RN030 e RN038: cancelar um lançamento efetivado gera a movimentação contrária (estorno)
const createReversalMovement = async (t, transaction) => {
  const original = await FinancialMovement.findOne({
    where: { transactionId: t.id, type: MOVEMENT[t.type] },
    transaction,
  });
  if (!original) return;

  await FinancialMovement.create(
    {
      userId: t.userId,
      accountId: original.accountId,
      transactionId: t.id,
      type: OPPOSITE[original.type],
      amount: original.amount,
      movementDate: today(),
      description: `Estorno: ${t.description}`,
    },
    { transaction },
  );
};

/* ---------- Consultas ---------- */

const buildWhere = (userId, filters) => {
  const where = { userId };
  const ref = today();

  if (filters.type) where.type = filters.type;
  if (filters.accountId) where.accountId = filters.accountId;
  if (filters.categoryId) where.categoryId = filters.categoryId;
  if (filters.creditCardId) where.creditCardId = filters.creditCardId;

  if (filters.from || filters.to) {
    where.competenceDate = {
      ...(filters.from && { [Op.gte]: filters.from }),
      ...(filters.to && { [Op.lte]: filters.to }),
    };
  }

  switch (filters.status) {
    case 'overdue':
      where.status = 'pending';
      where.dueDate = { [Op.lt]: ref };
      break;
    case 'pending':
      where.status = 'pending';
      break;
    case 'settled':
      where.status = { [Op.in]: ['paid', 'received'] };
      break;
    case undefined:
      break;
    default:
      where.status = filters.status;
  }

  if (filters.q) where.description = { [Op.iLike]: `%${filters.q.replace(/[%_\\]/g, '\\$&')}%` };

  return where;
};

const summarize = async (where) => {
  const rows = await Transaction.findAll({
    attributes: ['type', 'status', [fn('SUM', col('amount')), 'total'], [fn('COUNT', col('id')), 'count']],
    where,
    group: ['type', 'status'],
    raw: true,
  });

  const sum = (type, statuses) =>
    rows.filter((r) => r.type === type && statuses.includes(r.status)).reduce((acc, r) => acc + toCents(r.total), 0);

  // RN077: separa o realizado do previsto
  const income = { realized: sum('income', ['received']), pending: sum('income', ['pending']) };
  const expense = { realized: sum('expense', ['paid']), pending: sum('expense', ['pending']) };

  return {
    income: { realized: centsToNumber(income.realized), pending: centsToNumber(income.pending) },
    expense: { realized: centsToNumber(expense.realized), pending: centsToNumber(expense.pending) },
    // RN010: resultado = recebido − pago
    result: centsToNumber(income.realized - expense.realized),
    count: rows.reduce((acc, r) => acc + Number(r.count), 0),
  };
};

const list = async (userId, filters) => {
  const where = buildWhere(userId, filters);
  const offset = (filters.page - 1) * filters.limit;

  const [{ rows, count }, summary] = await Promise.all([
    Transaction.findAndCountAll({
      where,
      include,
      order: [
        [literal(`"Transaction"."${filters.sort}"`), filters.order.toUpperCase()],
        ['createdAt', 'DESC'],
      ],
      limit: filters.limit,
      offset,
      distinct: true,
    }),
    summarize(where),
  ]);

  return {
    items: rows.map(serialize),
    page: filters.page,
    limit: filters.limit,
    total: count,
    totalPages: Math.max(1, Math.ceil(count / filters.limit)),
    summary,
  };
};

const get = async (userId, id) => serialize(await findOwned(Transaction, id, userId, { include, notFoundMessage: 'Lançamento não encontrado.' }));

/* ---------- Escrita ---------- */

const create = async (userId, data) => {
  await ensureAccount(userId, data.accountId);
  await ensureCategory(userId, data.categoryId, data.type);

  const { settled, paymentDate, ...fields } = data;

  // RN029: criar já efetivado grava o lançamento e a movimentação na mesma transação
  const created = await sequelize.transaction(async (transaction) => {
    const t = await Transaction.create(
      {
        ...fields,
        userId,
        status: settled ? SETTLED[data.type] : 'pending',
        paymentDate: settled ? paymentDate : null,
      },
      { transaction },
    );
    if (settled) await createSettlementMovement(t, transaction);
    return t;
  });

  return get(userId, created.id);
};

const EDITABLE_WHEN_SETTLED = ['description', 'notes', 'categoryId'];

const update = async (userId, id, data) => {
  const t = await findOwned(Transaction, id, userId, { notFoundMessage: 'Lançamento não encontrado.' });

  if (t.status === 'canceled') throw AppError.conflict('Lançamentos cancelados não podem ser editados.', 'TRANSACTION_CANCELED');
  if (t.creditCardId) {
    const blocked = Object.keys(data).filter((key) => !['description', 'notes', 'categoryId'].includes(key));
    if (blocked.length) ensureNotCardInstallment(t);
  }

  // Valor, conta e datas de algo já pago mudariam o saldo: é preciso cancelar e lançar de novo
  if (t.status !== 'pending') {
    const blocked = Object.keys(data).filter((key) => !EDITABLE_WHEN_SETTLED.includes(key));
    if (blocked.length) {
      throw AppError.conflict(
        'Este lançamento já foi efetivado. Só a descrição, a categoria e as observações podem mudar. Para alterar valor, conta ou datas, cancele e lance de novo.',
        'TRANSACTION_SETTLED',
      );
    }
  }

  if (data.accountId && data.accountId !== t.accountId) await ensureAccount(userId, data.accountId);
  if (data.categoryId && data.categoryId !== t.categoryId) await ensureCategory(userId, data.categoryId, t.type);

  await t.update(data);
  return get(userId, id);
};

/**
 * Pagar (despesa) ou receber (receita).
 * RN035/RN028: cria a movimentação. RN036: grava a data de pagamento.
 * RN039: o lançamento é travado (SELECT ... FOR UPDATE) para dois cliques
 * simultâneos não gerarem duas saídas; o índice único no banco é a segunda barreira.
 */
const settle = async (userId, id, expectedType, { paymentDate, accountId }) => {
  await sequelize.transaction(async (transaction) => {
    const t = await Transaction.findOne({ where: { id, userId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!t) throw AppError.notFound('Lançamento não encontrado.');
    ensureNotCardInstallment(t);

    if (t.type !== expectedType) {
      throw AppError.conflict(
        expectedType === 'expense' ? 'Só despesas podem ser pagas. Use "receber" para receitas.' : 'Só receitas podem ser recebidas. Use "pagar" para despesas.',
        'WRONG_TYPE',
      );
    }
    if (t.status !== 'pending') {
      const already = t.status === 'canceled' ? 'foi cancelado' : expectedType === 'expense' ? 'já foi pago' : 'já foi recebido';
      throw AppError.conflict(`Este lançamento ${already}.`, 'ALREADY_SETTLED');
    }

    if (accountId && accountId !== t.accountId) {
      await ensureAccount(userId, accountId, { transaction });
      t.accountId = accountId;
    } else {
      await ensureAccount(userId, t.accountId, { transaction });
    }

    t.status = SETTLED[t.type];
    t.paymentDate = paymentDate || today();
    await t.save({ transaction });
    await createSettlementMovement(t, transaction);
  });

  return get(userId, id);
};

const pay = (userId, id, body) => settle(userId, id, 'expense', body);
const receive = (userId, id, body) => settle(userId, id, 'income', body);

// Cancela mantendo o histórico. Se já tinha sido efetivado, estorna (RN030, RN038).
const cancel = async (userId, id) => {
  await sequelize.transaction(async (transaction) => {
    const t = await Transaction.findOne({ where: { id, userId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!t) throw AppError.notFound('Lançamento não encontrado.');
    ensureNotCardInstallment(t);
    if (t.status === 'canceled') throw AppError.conflict('Este lançamento já está cancelado.', 'TRANSACTION_CANCELED');

    if (t.status !== 'pending') await createReversalMovement(t, transaction);
    t.status = 'canceled';
    await t.save({ transaction });
  });

  return get(userId, id);
};

/**
 * Excluir: lançamento sem movimentação some de vez.
 * Com movimentação, é cancelado e estornado, preservando o histórico do saldo.
 */
const remove = async (userId, id) => {
  const t = await findOwned(Transaction, id, userId, { notFoundMessage: 'Lançamento não encontrado.' });
  ensureNotCardInstallment(t);
  const movements = await FinancialMovement.count({ where: { transactionId: id } });

  if (movements > 0) {
    if (t.status !== 'canceled') await cancel(userId, id);
    return { action: 'canceled', message: 'O lançamento já tinha mexido no saldo, então foi cancelado e estornado.' };
  }

  await t.destroy();
  return { action: 'deleted', message: 'Lançamento excluído.' };
};

module.exports = { list, get, create, update, pay, receive, cancel, remove, summarize, buildWhere, displayStatus };
