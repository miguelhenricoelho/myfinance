const { Op } = require('sequelize');
const { sequelize, Transfer, Account, FinancialMovement } = require('../../database');
const AppError = require('../../utils/AppError');
const { findOwned } = require('../../utils/ownership');
const { toCents, centsToNumber } = require('../../utils/money');
const { today } = require('../../utils/dates');

const include = [
  { model: Account, as: 'source', attributes: ['id', 'name', 'type'] },
  { model: Account, as: 'destination', attributes: ['id', 'name', 'type'] },
];

const serialize = (t) => ({
  id: t.id,
  amount: centsToNumber(toCents(t.amount)),
  transferDate: t.transferDate,
  description: t.description,
  status: t.status,
  source: t.source ? { id: t.source.id, name: t.source.name, type: t.source.type } : null,
  destination: t.destination ? { id: t.destination.id, name: t.destination.name, type: t.destination.type } : null,
  createdAt: t.createdAt,
});

const fail = (field, message) => new AppError(message, 422, 'VALIDATION_ERROR', [{ field, message }]);

const ensureActiveAccount = async (userId, id, field, transaction) => {
  const account = await Account.findOne({ where: { id, userId }, transaction });
  if (!account) throw fail(field, 'Conta não encontrada.');
  if (account.status !== 'active') throw fail(field, 'Esta conta está desativada.');
  return account;
};

const list = async (userId, { accountId, from, to, status, page, limit }) => {
  const where = { userId };
  if (status !== 'all') where.status = status;
  if (accountId) where[Op.or] = [{ sourceAccountId: accountId }, { destinationAccountId: accountId }];
  if (from || to) {
    where.transferDate = { ...(from && { [Op.gte]: from }), ...(to && { [Op.lte]: to }) };
  }

  const { rows, count } = await Transfer.findAndCountAll({
    where,
    include,
    order: [
      ['transferDate', 'DESC'],
      ['createdAt', 'DESC'],
    ],
    limit,
    offset: (page - 1) * limit,
    distinct: true,
  });

  return { items: rows.map(serialize), page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) };
};

const get = async (userId, id) =>
  serialize(await findOwned(Transfer, id, userId, { include, notFoundMessage: 'Transferência não encontrada.' }));

/**
 * RN060 e RN061: a saída na origem e a entrada no destino acontecem na mesma transação do banco.
 * RN017 e RN062: transferência não é lançamento, então nunca entra como receita ou despesa.
 */
const create = async (userId, data) => {
  const transfer = await sequelize.transaction(async (transaction) => {
    const source = await ensureActiveAccount(userId, data.sourceAccountId, 'sourceAccountId', transaction);
    const destination = await ensureActiveAccount(userId, data.destinationAccountId, 'destinationAccountId', transaction);

    const t = await Transfer.create({ ...data, userId, status: 'completed' }, { transaction });

    const base = { userId, transferId: t.id, amount: t.amount, movementDate: t.transferDate };
    await FinancialMovement.bulkCreate(
      [
        { ...base, accountId: source.id, type: 'out', description: `Transferência para ${destination.name}` },
        { ...base, accountId: destination.id, type: 'in', description: `Transferência de ${source.name}` },
      ],
      { transaction },
    );
    return t;
  });

  return get(userId, transfer.id);
};

/** Cancela devolvendo o dinheiro: cria as movimentações contrárias, também numa só transação. */
const cancel = async (userId, id) => {
  await sequelize.transaction(async (transaction) => {
    const t = await Transfer.findOne({ where: { id, userId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!t) throw AppError.notFound('Transferência não encontrada.');
    if (t.status === 'canceled') throw AppError.conflict('Esta transferência já foi cancelada.', 'TRANSFER_CANCELED');

    const base = { userId, transferId: t.id, amount: t.amount, movementDate: today() };
    await FinancialMovement.bulkCreate(
      [
        { ...base, accountId: t.sourceAccountId, type: 'in', description: 'Estorno de transferência' },
        { ...base, accountId: t.destinationAccountId, type: 'out', description: 'Estorno de transferência' },
      ],
      { transaction },
    );

    t.status = 'canceled';
    await t.save({ transaction });
  });

  return get(userId, id);
};

module.exports = { list, get, create, cancel };
