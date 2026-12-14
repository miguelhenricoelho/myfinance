const { Op } = require('sequelize');
const { Transaction, Account, Category, FinancialGoal, CreditCard, RecurringExpense } = require('../../database');
const { toCents, centsToNumber } = require('../../utils/money');
const { visibleTo } = require('../categories/categories.service');

/**
 * Busca rápida (Ctrl + K): procura o texto em tudo que é do usuário.
 * Sempre filtrada pelo dono (RN006).
 */
const search = async (userId, { q }) => {
  const like = { [Op.iLike]: `%${q.replace(/[%_\\]/g, '\\$&')}%` };
  const money = (value) => centsToNumber(toCents(value));

  const [transactions, accounts, categories, goals, cards, recurrences] = await Promise.all([
    Transaction.findAll({
      where: { userId, description: like, status: { [Op.ne]: 'canceled' } },
      include: [{ model: Category, as: 'category', attributes: ['name', 'color', 'icon'] }],
      order: [['competenceDate', 'DESC']],
      limit: 6,
    }),
    Account.findAll({ where: { userId, [Op.or]: [{ name: like }, { institution: like }] }, limit: 4 }),
    Category.findAll({ where: { ...visibleTo(userId), name: like, status: 'active' }, limit: 4 }),
    FinancialGoal.findAll({ where: { userId, name: like }, limit: 4 }),
    CreditCard.findAll({ where: { userId, [Op.or]: [{ name: like }, { institution: like }] }, limit: 4 }),
    RecurringExpense.findAll({ where: { userId, description: like }, limit: 4 }),
  ]);

  return {
    transactions: transactions.map((t) => ({
      id: t.id,
      type: t.type,
      description: t.description,
      amount: money(t.amount),
      competenceDate: t.competenceDate,
      status: t.status,
      category: t.category ? { name: t.category.name, color: t.category.color, icon: t.category.icon } : null,
    })),
    accounts: accounts.map((a) => ({ id: a.id, name: a.name, institution: a.institution, status: a.status })),
    categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type, color: c.color, icon: c.icon })),
    goals: goals.map((g) => ({ id: g.id, name: g.name, status: g.status })),
    creditCards: cards.map((c) => ({ id: c.id, name: c.name, color: c.color, status: c.status })),
    recurrences: recurrences.map((r) => ({ id: r.id, description: r.description, amount: money(r.amount), status: r.status })),
  };
};

module.exports = { search };
