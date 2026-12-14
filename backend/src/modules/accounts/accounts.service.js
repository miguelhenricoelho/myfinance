const { QueryTypes } = require('sequelize');
const { sequelize, Account, Transaction, FinancialMovement, CreditCard, RecurringExpense } = require('../../database');
const { findOwned } = require('../../utils/ownership');
const { toCents, centsToNumber } = require('../../utils/money');

/**
 * RN011 e RN015: saldo = saldo inicial + entradas − saídas efetivadas.
 * Só a tabela de movimentações entra na conta. Lançamentos pendentes
 * não geram movimentação, então não mexem no saldo (RN012, RN027, RN034).
 */
const BALANCES_SQL = `
  SELECT a.id,
         a.initial_balance
           + COALESCE(SUM(CASE WHEN m.type = 'in' THEN m.amount ELSE -m.amount END), 0) AS balance,
         COUNT(m.id)::int AS movements
  FROM accounts a
  LEFT JOIN financial_movements m ON m.account_id = a.id
  WHERE a.user_id = :userId
  GROUP BY a.id
`;

const balancesByAccount = async (userId) => {
  const rows = await sequelize.query(BALANCES_SQL, { replacements: { userId }, type: QueryTypes.SELECT });
  return new Map(rows.map((row) => [row.id, { balance: toCents(row.balance), movements: row.movements }]));
};

const serialize = (account, info = { balance: toCents(account.initialBalance), movements: 0 }) => ({
  id: account.id,
  name: account.name,
  type: account.type,
  institution: account.institution,
  initialBalance: centsToNumber(toCents(account.initialBalance)),
  balance: centsToNumber(info.balance),
  hasMovements: info.movements > 0,
  status: account.status,
  createdAt: account.createdAt,
});

const list = async (userId, { status }) => {
  const where = { userId };
  if (status !== 'all') where.status = status;

  const [accounts, balances] = await Promise.all([
    Account.findAll({ where, order: [['status', 'ASC'], ['createdAt', 'ASC']] }),
    balancesByAccount(userId),
  ]);

  const items = accounts.map((account) => serialize(account, balances.get(account.id)));
  // Saldo total considera só as contas ativas
  const totalCents = items
    .filter((account) => account.status === 'active')
    .reduce((sum, account) => sum + toCents(account.balance), 0);

  return { items, totalBalance: centsToNumber(totalCents) };
};

const get = async (userId, id) => {
  const account = await findOwned(Account, id, userId, { notFoundMessage: 'Conta não encontrada.' });
  const balances = await balancesByAccount(userId);
  return serialize(account, balances.get(account.id));
};

// RN013: a conta nasce ligada ao usuário autenticado; RN014: com o saldo inicial
const create = async (userId, data) => {
  const account = await Account.create({ ...data, userId });
  return serialize(account);
};

const update = async (userId, id, data) => {
  const account = await findOwned(Account, id, userId, { notFoundMessage: 'Conta não encontrada.' });
  await account.update(data);
  return get(userId, id);
};

/**
 * RN016: conta com histórico não é apagada, é desativada.
 * Conta sem nenhum lançamento nem movimentação pode ser excluída de verdade.
 */
const remove = async (userId, id) => {
  const account = await findOwned(Account, id, userId, { notFoundMessage: 'Conta não encontrada.' });

  const counts = await Promise.all([
    Transaction.count({ where: { accountId: id } }),
    FinancialMovement.count({ where: { accountId: id } }),
    CreditCard.count({ where: { accountId: id } }),
    RecurringExpense.count({ where: { accountId: id } }),
  ]);

  if (counts.some((count) => count > 0)) {
    await account.update({ status: 'inactive' });
    return { action: 'deactivated', message: 'A conta tem histórico, então foi desativada em vez de excluída.' };
  }

  await account.destroy();
  return { action: 'deleted', message: 'Conta excluída.' };
};

const balance = async (userId, id) => {
  const account = await get(userId, id);
  return { accountId: id, initialBalance: account.initialBalance, balance: account.balance };
};

// Histórico de movimentações da conta, da mais recente para a mais antiga
const movements = async (userId, id) => {
  await findOwned(Account, id, userId, { notFoundMessage: 'Conta não encontrada.' });

  const rows = await FinancialMovement.findAll({
    where: { accountId: id, userId },
    include: [{ model: Transaction, as: 'transaction', attributes: ['id', 'description', 'type'] }],
    order: [
      ['movementDate', 'DESC'],
      ['createdAt', 'DESC'],
    ],
    limit: 200,
  });

  return rows.map((m) => ({
    id: m.id,
    type: m.type,
    amount: centsToNumber(toCents(m.amount)),
    movementDate: m.movementDate,
    description: m.description || m.transaction?.description || null,
    transactionId: m.transactionId,
  }));
};

module.exports = { list, get, create, update, remove, balance, movements, balancesByAccount };
