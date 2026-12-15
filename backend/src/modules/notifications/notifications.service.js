const { Op } = require('sequelize');
const { Transaction, Account, FinancialGoal } = require('../../database');
const { toCents, centsToNumber } = require('../../utils/money');
const { today, addDays, parts } = require('../../utils/dates');
const budgetsService = require('../budgets/budgets.service');
const cardsService = require('../credit-cards/credit-cards.service');

const money = (value) => centsToNumber(toCents(value));
const MAX_OVERDUE = 10;

/**
 * Avisos do sininho, calculados na hora a partir dos dados do usuário (nada fica guardado).
 * Cada aviso tem um id que muda quando a situação muda (ex.: de "vence amanhã" para "venceu"),
 * assim o aviso volta a aparecer como novo. O "lido" fica no navegador.
 */
const list = async (userId) => {
  const ref = today();
  const tomorrow = addDays(ref, 1);
  const { year, month } = parts(ref);
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [expenses, invoices, budget, goals] = await Promise.all([
    // Contas a pagar vencidas ou que vencem até amanhã (as parcelas de cartão vêm na fatura)
    Transaction.findAll({
      where: { userId, type: 'expense', status: 'pending', creditCardId: null, dueDate: { [Op.lte]: tomorrow } },
      include: [{ model: Account, as: 'account', attributes: ['name'] }],
      order: [['dueDate', 'DESC']],
      limit: MAX_OVERDUE + 5,
    }),
    cardsService.upcomingInvoices(userId, addDays(ref, 3)),
    budgetsService.forMonth(userId, month, year),
    FinancialGoal.findAll({ where: { userId, status: 'completed', updatedAt: { [Op.gte]: monthAgo } } }),
  ]);

  const items = [];

  for (const t of expenses) {
    const state = t.dueDate < ref ? 'overdue' : t.dueDate === ref ? 'today' : 'tomorrow';
    items.push({
      id: `tx:${t.id}:${state}`,
      kind: 'expense',
      tone: state === 'overdue' ? 'danger' : 'warning',
      title: state === 'overdue' ? `${t.description} venceu` : `${t.description} vence ${state === 'today' ? 'hoje' : 'amanhã'}`,
      body: t.account?.name ? `Pagamento pela conta ${t.account.name}.` : 'Conta a pagar.',
      amount: money(t.amount),
      date: t.dueDate,
      link: '/app/lancamentos',
    });
  }

  for (const invoice of invoices) {
    const state = invoice.status === 'overdue' ? 'overdue' : invoice.dueDate === ref ? 'today' : 'soon';
    const when = state === 'overdue' ? 'venceu' : state === 'today' ? 'vence hoje' : `vence dia ${invoice.dueDate.slice(8, 10)}`;
    items.push({
      id: `inv:${invoice.id}:${state}`,
      kind: 'invoice',
      tone: state === 'overdue' ? 'danger' : 'warning',
      title: `Fatura ${invoice.creditCard.name} ${when}`,
      body: 'Pague a fatura para liberar o limite do cartão.',
      amount: invoice.total,
      date: invoice.dueDate,
      link: `/app/cartoes/${invoice.creditCard.id}`,
    });
  }

  // RN072 e RN073: 80% do limite e limite estourado
  for (const item of budget?.items || []) {
    if (item.state === 'ok') continue;
    const over = item.state === 'over';
    items.push({
      id: `budget:${budget.id}:${item.categoryId}:${item.state}`,
      kind: 'budget',
      tone: over ? 'danger' : 'warning',
      title: over ? `Orçamento de ${item.name} estourou` : `${item.name} chegou a ${Math.floor(item.percent)}% do orçamento`,
      body: over
        ? `Passou ${centsToNumber(toCents(item.spent) - toCents(item.limit)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} do limite do mês.`
        : `Restam ${item.available.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} até o limite do mês.`,
      amount: item.spent,
      date: ref,
      link: '/app/orcamentos',
    });
  }

  for (const goal of goals) {
    items.push({
      id: `goal:${goal.id}:completed`,
      kind: 'goal',
      tone: 'success',
      title: `Meta "${goal.name}" concluída`,
      body: 'Você juntou o valor que tinha planejado. Parabéns!',
      amount: money(goal.targetAmount),
      date: goal.updatedAt.toISOString().slice(0, 10),
      link: '/app/metas',
    });
  }

  // Mais urgentes primeiro: vencidos, depois avisos, depois conquistas
  const weight = { danger: 0, warning: 1, success: 2 };
  return items.sort((a, b) => weight[a.tone] - weight[b.tone] || a.date.localeCompare(b.date));
};

module.exports = { list };
