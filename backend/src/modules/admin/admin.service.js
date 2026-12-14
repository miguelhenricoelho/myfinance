const { Op, fn, col, literal, where: sqlWhere } = require('sequelize');
const { User, Account, Transaction, Category, CreditCard, RecurringExpense, FinancialGoal } = require('../../database');
const AppError = require('../../utils/AppError');
const { today, addDays, shiftMonth, parts, pad } = require('../../utils/dates');

/**
 * Painel administrativo (seção 3.2 do briefing).
 * Só números de uso e dados cadastrais: o administrador NÃO vê valores,
 * lançamentos nem saldos dos usuários.
 */

const escapeLike = (text) => text.replace(/[%_\\]/g, '\\$&');

const stats = async () => {
  const since30 = new Date(`${addDays(today(), -30)}T00:00:00-03:00`);
  const since7 = new Date(`${addDays(today(), -7)}T00:00:00-03:00`);

  const [byStatus, newUsers, activeWeek, accounts, transactions, cards, recurrences, goals, signups] = await Promise.all([
    User.findAll({ attributes: ['status', [fn('COUNT', col('id')), 'total']], group: ['status'], raw: true }),
    User.count({ where: { createdAt: { [Op.gte]: since30 } } }),
    User.count({ where: { lastLoginAt: { [Op.gte]: since7 } } }),
    Account.count(),
    Transaction.count(),
    CreditCard.count(),
    RecurringExpense.count({ where: { status: 'active' } }),
    FinancialGoal.count(),
    User.findAll({
      attributes: [[fn('to_char', col('created_at'), 'YYYY-MM'), 'month'], [fn('COUNT', col('id')), 'total']],
      where: { createdAt: { [Op.gte]: literal(`date_trunc('month', NOW()) - INTERVAL '5 months'`) } },
      group: [literal('1')],
      raw: true,
    }),
  ]);

  const status = Object.fromEntries(byStatus.map((row) => [row.status, Number(row.total)]));
  const now = parts(today());
  const perMonth = new Map(signups.map((row) => [row.month, Number(row.total)]));

  return {
    users: {
      total: Object.values(status).reduce((a, b) => a + b, 0),
      active: status.active || 0,
      pending: status.pending || 0,
      inactive: status.inactive || 0,
      newLast30Days: newUsers,
      activeLast7Days: activeWeek,
    },
    usage: { accounts, transactions, creditCards: cards, activeRecurrences: recurrences, goals },
    signups: Array.from({ length: 6 }, (_, i) => {
      const { year, month } = shiftMonth(now.year, now.month, i - 5);
      const key = `${year}-${pad(month)}`;
      return { key, year, month, total: perMonth.get(key) || 0 };
    }),
  };
};

const listUsers = async ({ q, status, page, limit }) => {
  const where = {};
  if (status !== 'all') where.status = status;
  if (q) {
    const like = `%${escapeLike(q)}%`;
    where[Op.or] = [{ name: { [Op.iLike]: like } }, { email: { [Op.iLike]: like } }];
  }

  const { rows, count } = await User.findAndCountAll({
    where,
    attributes: {
      include: [
        [literal('(SELECT COUNT(*) FROM accounts a WHERE a.user_id = "User"."id")::int'), 'accountsCount'],
        [literal('(SELECT COUNT(*) FROM transactions t WHERE t.user_id = "User"."id")::int'), 'transactionsCount'],
      ],
    },
    order: [['createdAt', 'DESC']],
    limit,
    offset: (page - 1) * limit,
  });

  return {
    items: rows.map((user) => ({
      ...user.toPublicJSON(),
      lastLoginAt: user.lastLoginAt,
      accountsCount: user.get('accountsCount'),
      transactionsCount: user.get('transactionsCount'),
    })),
    page,
    limit,
    total: count,
    totalPages: Math.max(1, Math.ceil(count / limit)),
  };
};

// Ativar ou desativar contas (RN007). Ninguém desativa a si mesmo.
const setUserStatus = async (adminId, id, status) => {
  if (adminId === id) throw AppError.conflict('Você não pode desativar a sua própria conta por aqui.', 'SELF_STATUS');
  const user = await User.findByPk(id);
  if (!user) throw AppError.notFound('Usuário não encontrado.');

  const changes = { status };
  // Ativar manualmente um cadastro pendente conta como confirmação
  if (status === 'active' && !user.emailVerifiedAt) changes.emailVerifiedAt = new Date();
  await user.update(changes);

  return { ...user.toPublicJSON(), lastLoginAt: user.lastLoginAt };
};

/* ---------- Categorias padrão ---------- */

const serializeCategory = (category, usage = 0) => ({
  id: category.id,
  name: category.name,
  type: category.type,
  color: category.color,
  icon: category.icon,
  status: category.status,
  usage,
});

const listDefaultCategories = async () => {
  const [categories, usage] = await Promise.all([
    Category.findAll({ where: { isDefault: true, userId: null }, order: [['type', 'ASC'], ['name', 'ASC']] }),
    Transaction.findAll({ attributes: ['categoryId', [fn('COUNT', col('id')), 'total']], group: ['categoryId'], raw: true }),
  ]);
  const byId = new Map(usage.map((row) => [row.categoryId, Number(row.total)]));
  return categories.map((c) => serializeCategory(c, byId.get(c.id) || 0));
};

const ensureUniqueDefault = async ({ name, type }, ignoreId) => {
  const clash = await Category.findOne({
    where: {
      isDefault: true,
      userId: null,
      type,
      ...(ignoreId && { id: { [Op.ne]: ignoreId } }),
      [Op.and]: [sqlWhere(fn('lower', col('name')), name.toLowerCase())],
    },
  });
  if (clash) throw AppError.conflict(`Já existe uma categoria padrão chamada "${clash.name}".`, 'CATEGORY_EXISTS');
};

const createDefaultCategory = async (data) => {
  await ensureUniqueDefault(data);
  const category = await Category.create({ ...data, userId: null, isDefault: true, status: 'active' });
  return serializeCategory(category);
};

// Categorias padrão não são apagadas (todo mundo usa): podem ser renomeadas ou desativadas
const updateDefaultCategory = async (id, data) => {
  const category = await Category.findOne({ where: { id, isDefault: true, userId: null } });
  if (!category) throw AppError.notFound('Categoria não encontrada.');
  if (data.name) await ensureUniqueDefault({ name: data.name, type: category.type }, id);
  await category.update(data);
  return serializeCategory(category);
};

module.exports = { stats, listUsers, setUserStatus, listDefaultCategories, createDefaultCategory, updateDefaultCategory };
