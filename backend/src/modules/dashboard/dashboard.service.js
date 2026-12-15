const { QueryTypes, Op } = require('sequelize');
const { sequelize, Transaction, FinancialMovement, Account, Category, Budget, FinancialGoal } = require('../../database');
const { toCents, centsToNumber } = require('../../utils/money');
const { today, monthRange, addDays } = require('../../utils/dates');
const accountsService = require('../accounts/accounts.service');
const transactionsService = require('../transactions/transactions.service');
const budgetsService = require('../budgets/budgets.service');
const goalsService = require('../goals/goals.service');
const cardsService = require('../credit-cards/credit-cards.service');

const money = (value) => centsToNumber(toCents(value));

/** Lista dos últimos N meses terminando em (year, month): [{ year, month, key: "2026-12" }] */
const lastMonths = (year, month, count) =>
  Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    return { year: y, month: m, key: `${y}-${String(m).padStart(2, '0')}` };
  });

/**
 * Indicadores do mês (RN008 a RN012).
 * Receitas e despesas pelo mês de competência; saldo pelo que de fato se moveu.
 */
const summary = async (userId, { month, year }) => {
  const [from, to] = monthRange(year, month);

  const [accounts, period, overdue, budget, goals] = await Promise.all([
    accountsService.list(userId, { status: 'active' }),
    transactionsService.summarize(transactionsService.buildWhere(userId, { from, to })),
    Transaction.findAll({
      attributes: [
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
        [sequelize.fn('SUM', sequelize.col('amount')), 'total'],
      ],
      where: { userId, type: 'expense', status: 'pending', dueDate: { [Op.lt]: today() } },
      raw: true,
    }),
    budgetsService.forMonth(userId, month, year),
    goalsService.list(userId, { status: 'active' }),
  ]);

  return {
    period: { month, year, from, to },
    totalBalance: accounts.totalBalance, // RN011
    accounts: accounts.items.length,
    income: period.income, // { realized, pending }
    expense: period.expense,
    result: period.result, // RN010
    transactions: period.count,
    overdue: { count: Number(overdue[0].count), total: money(overdue[0].total || 0) },
    // Alertas de orçamento (RN072, RN073) e metas em andamento (seção 4.2)
    budget: budget
      ? { id: budget.id, totals: budget.totals, alerts: budget.items.filter((i) => i.state !== 'ok') }
      : null,
    goals: goals.slice(0, 4),
  };
};

/** Receitas x despesas por mês de competência: realizado e previsto (gráficos 1 e 4). */
const monthlyComparison = async (userId, { month, year, months }) => {
  const series = lastMonths(year, month, months);
  const from = `${series[0].key}-01`;
  const [, to] = monthRange(year, month);

  const rows = await sequelize.query(
    `SELECT to_char(competence_date, 'YYYY-MM') AS key, type, status, SUM(amount) AS total
       FROM transactions
      WHERE user_id = :userId
        AND competence_date BETWEEN :from AND :to
        AND status <> 'canceled'
      GROUP BY 1, 2, 3`,
    { replacements: { userId, from, to }, type: QueryTypes.SELECT },
  );

  return series.map(({ key, year: y, month: m }) => {
    const pick = (type, statuses) =>
      rows.filter((r) => r.key === key && r.type === type && statuses.includes(r.status)).reduce((acc, r) => acc + toCents(r.total), 0);

    const income = pick('income', ['received']);
    const expense = pick('expense', ['paid']);
    return {
      key,
      year: y,
      month: m,
      income: centsToNumber(income),
      expense: centsToNumber(expense),
      incomePending: centsToNumber(pick('income', ['pending'])),
      expensePending: centsToNumber(pick('expense', ['pending'])),
      result: centsToNumber(income - expense),
    };
  });
};

/** Despesas pagas no mês, agrupadas por categoria (gráfico 2). */
const expensesByCategory = async (userId, { month, year }) => {
  const [from, to] = monthRange(year, month);

  const rows = await Transaction.findAll({
    attributes: ['categoryId', [sequelize.fn('SUM', sequelize.col('amount')), 'total'], [sequelize.fn('COUNT', sequelize.col('Transaction.id')), 'count']],
    where: { userId, type: 'expense', status: 'paid', competenceDate: { [Op.between]: [from, to] } },
    include: [{ model: Category, as: 'category', attributes: ['name', 'color', 'icon'] }],
    group: ['categoryId', 'category.id'],
    raw: true,
    nest: true,
  });

  const totalCents = rows.reduce((acc, r) => acc + toCents(r.total), 0);

  return {
    total: centsToNumber(totalCents),
    items: rows
      .map((r) => ({
        categoryId: r.categoryId,
        name: r.category.name,
        color: r.category.color,
        icon: r.category.icon,
        total: money(r.total),
        count: Number(r.count),
        share: totalCents ? Math.round((toCents(r.total) / totalCents) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.total - a.total),
  };
};

/**
 * Evolução do saldo (gráfico 3): saldo total das contas ativas no último dia de cada mês.
 * Saldo = saldos iniciais + movimentações efetivadas até a data (mesma regra do RN011).
 */
const balanceEvolution = async (userId, { month, year, months }) => {
  const series = lastMonths(year, month, months).map((m) => ({ ...m, end: monthRange(m.year, m.month)[1] }));

  const rows = await sequelize.query(
    `SELECT s.end_date::text AS end_date,
            COALESCE((SELECT SUM(a.initial_balance) FROM accounts a
                       WHERE a.user_id = :userId AND a.status = 'active'), 0)
          + COALESCE((SELECT SUM(CASE WHEN m.type = 'in' THEN m.amount ELSE -m.amount END)
                        FROM financial_movements m JOIN accounts a ON a.id = m.account_id
                       WHERE m.user_id = :userId AND a.status = 'active'
                         AND m.movement_date <= s.end_date), 0) AS balance
       FROM unnest(ARRAY[:ends]::date[]) AS s(end_date)`,
    { replacements: { userId, ends: series.map((s) => s.end) }, type: QueryTypes.SELECT },
  );

  const byEnd = new Map(rows.map((r) => [r.end_date, money(r.balance)]));
  return series.map(({ key, year: y, month: m, end }) => ({ key, year: y, month: m, date: end, balance: byEnd.get(end) ?? 0 }));
};

/** Últimas movimentações (o que de fato entrou e saiu). */
const recentMovements = async (userId, { limit }) => {
  const rows = await FinancialMovement.findAll({
    where: { userId },
    include: [
      { model: Account, as: 'account', attributes: ['name'] },
      { model: Transaction, as: 'transaction', attributes: ['description'], include: [{ model: Category, as: 'category', attributes: ['name', 'color', 'icon'] }] },
    ],
    order: [
      ['movementDate', 'DESC'],
      ['createdAt', 'DESC'],
    ],
    limit,
  });

  return rows.map((m) => ({
    id: m.id,
    type: m.type,
    amount: money(m.amount),
    date: m.movementDate,
    description: m.description || m.transaction?.description,
    account: m.account?.name,
    category: m.transaction?.category
      ? { name: m.transaction.category.name, color: m.transaction.category.color, icon: m.transaction.category.icon }
      : null,
  }));
};

/** Próximas contas a vencer: despesas pendentes com vencimento, começando pelas vencidas. */
const upcoming = async (userId, { limit }) => {
  // Parcelas de cartão não aparecem uma a uma: aparecem somadas na fatura
  const [rows, invoices] = await Promise.all([
    Transaction.findAll({
      where: { userId, type: 'expense', status: 'pending', creditCardId: null, dueDate: { [Op.ne]: null } },
      include: [{ model: Account, as: 'account', attributes: ['name'] }],
      order: [['dueDate', 'ASC']],
      limit,
    }),
    cardsService.upcomingInvoices(userId, addDays(today(), 45)),
  ]);

  const items = [
    ...rows.map((t) => ({
      id: t.id,
      kind: 'transaction',
      description: t.description,
      amount: money(t.amount),
      dueDate: t.dueDate,
      displayStatus: transactionsService.displayStatus(t),
      account: t.account?.name,
    })),
    ...invoices.map((invoice) => ({
      id: invoice.id,
      kind: 'invoice',
      description: `Fatura ${invoice.creditCard.name}`,
      amount: invoice.total,
      dueDate: invoice.dueDate,
      displayStatus: invoice.status === 'overdue' ? 'overdue' : 'pending',
      account: 'Cartão de crédito',
    })),
  ];

  return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, limit);
};

/** Primeiros passos: o que a pessoa já fez desde o cadastro. */
const onboarding = async (userId) => {
  const [accounts, transactions, settled, budgets, goals] = await Promise.all([
    Account.count({ where: { userId } }),
    Transaction.count({ where: { userId } }),
    Transaction.count({ where: { userId, status: { [Op.in]: ['paid', 'received'] } } }),
    Budget.count({ where: { userId } }),
    FinancialGoal.count({ where: { userId } }),
  ]);
  const steps = { account: accounts > 0, transaction: transactions > 0, settled: settled > 0, budget: budgets > 0, goal: goals > 0 };
  return { steps, done: Object.values(steps).filter(Boolean).length, total: Object.keys(steps).length };
};

module.exports = { onboarding, summary, monthlyComparison, expensesByCategory, balanceEvolution, recentMovements, upcoming, lastMonths };
