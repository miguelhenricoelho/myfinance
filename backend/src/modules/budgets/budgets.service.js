const { Op, fn, col } = require('sequelize');
const { sequelize, Budget, BudgetCategory, Category, Transaction } = require('../../database');
const AppError = require('../../utils/AppError');
const { findOwned } = require('../../utils/ownership');
const { toCents, centsToNumber } = require('../../utils/money');
const { monthRange } = require('../../utils/dates');
const { visibleTo } = require('../categories/categories.service');

const ALERT_AT = 0.8; // RN072

/** RN071: só despesas efetivamente pagas contam no realizado do orçamento. */
const spentByCategory = async (userId, month, year) => {
  const [from, to] = monthRange(year, month);
  const rows = await Transaction.findAll({
    attributes: ['categoryId', [fn('SUM', col('amount')), 'total']],
    where: { userId, type: 'expense', status: 'paid', competenceDate: { [Op.between]: [from, to] } },
    group: ['categoryId'],
    raw: true,
  });
  return new Map(rows.map((r) => [r.categoryId, toCents(r.total)]));
};

// RN072 (alerta aos 80%) e RN073 (limite ultrapassado)
const stateOf = (spent, limit) => (spent > limit ? 'over' : spent >= limit * ALERT_AT ? 'alert' : 'ok');

const buildProgress = async (userId, budget) => {
  const spent = await spentByCategory(userId, budget.month, budget.year);

  const items = budget.items
    .map((item) => {
      const limit = toCents(item.limitAmount);
      const used = spent.get(item.categoryId) || 0;
      return {
        id: item.id,
        categoryId: item.categoryId,
        name: item.category?.name,
        color: item.category?.color,
        icon: item.category?.icon,
        limit: centsToNumber(limit),
        spent: centsToNumber(used),
        available: centsToNumber(limit - used),
        percent: limit ? Math.round((used / limit) * 1000) / 10 : 0,
        state: stateOf(used, limit),
      };
    })
    .sort((a, b) => b.percent - a.percent);

  const limitTotal = items.reduce((acc, i) => acc + toCents(i.limit), 0);
  const spentTotal = items.reduce((acc, i) => acc + toCents(i.spent), 0);

  return {
    id: budget.id,
    month: budget.month,
    year: budget.year,
    status: budget.status,
    totals: {
      limit: centsToNumber(limitTotal),
      spent: centsToNumber(spentTotal),
      available: centsToNumber(limitTotal - spentTotal),
      percent: limitTotal ? Math.round((spentTotal / limitTotal) * 1000) / 10 : 0,
      state: stateOf(spentTotal, limitTotal),
      alerts: items.filter((i) => i.state === 'alert').length,
      over: items.filter((i) => i.state === 'over').length,
    },
    items,
  };
};

const includeItems = [
  { model: BudgetCategory, as: 'items', include: [{ model: Category, as: 'category', attributes: ['name', 'color', 'icon', 'type'] }] },
];

const load = (userId, id) => findOwned(Budget, id, userId, { include: includeItems, notFoundMessage: 'Orçamento não encontrado.' });

// RN074: histórico de orçamentos para comparar meses
const list = async (userId, { year }) => {
  const budgets = await Budget.findAll({
    where: { userId, ...(year && { year }) },
    include: includeItems,
    order: [
      ['year', 'DESC'],
      ['month', 'DESC'],
    ],
  });
  return Promise.all(budgets.map((b) => buildProgress(userId, b)));
};

const progress = async (userId, id) => buildProgress(userId, await load(userId, id));

/** Orçamento de um mês específico (usado pelo painel), ou null. */
const forMonth = async (userId, month, year) => {
  const budget = await Budget.findOne({ where: { userId, month, year }, include: includeItems });
  return budget ? buildProgress(userId, budget) : null;
};

// Só categorias de despesa visíveis ao usuário
const ensureCategories = async (userId, items, transaction) => {
  const ids = items.map((i) => i.categoryId);
  const found = await Category.findAll({ where: { id: ids, ...visibleTo(userId) }, transaction });
  const byId = new Map(found.map((c) => [c.id, c]));

  items.forEach((item, index) => {
    const category = byId.get(item.categoryId);
    const fail = (message) => new AppError(message, 422, 'VALIDATION_ERROR', [{ field: `items.${index}.categoryId`, message }]);
    if (!category) throw fail('Categoria não encontrada.');
    if (category.type !== 'expense') throw fail('Orçamentos usam só categorias de despesa.');
  });
};

const create = async (userId, { month, year, items }) => {
  const exists = await Budget.count({ where: { userId, month, year } });
  if (exists) throw AppError.conflict('Já existe um orçamento para este mês. Edite o existente.', 'BUDGET_EXISTS');

  const budget = await sequelize.transaction(async (transaction) => {
    await ensureCategories(userId, items, transaction);
    const b = await Budget.create({ userId, month, year }, { transaction });
    await BudgetCategory.bulkCreate(
      items.map((i) => ({ budgetId: b.id, categoryId: i.categoryId, limitAmount: i.limitAmount })),
      { transaction },
    );
    return b;
  });

  return progress(userId, budget.id);
};

// Substitui os limites do mês pelos enviados
const update = async (userId, id, { items }) => {
  const budget = await load(userId, id);
  await sequelize.transaction(async (transaction) => {
    await ensureCategories(userId, items, transaction);
    await BudgetCategory.destroy({ where: { budgetId: budget.id }, transaction });
    await BudgetCategory.bulkCreate(
      items.map((i) => ({ budgetId: budget.id, categoryId: i.categoryId, limitAmount: i.limitAmount })),
      { transaction },
    );
  });
  return progress(userId, id);
};

const remove = async (userId, id) => {
  const budget = await load(userId, id);
  await budget.destroy();
  return { action: 'deleted', message: 'Orçamento excluído.' };
};

module.exports = { list, progress, forMonth, create, update, remove };
