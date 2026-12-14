const { Op } = require('sequelize');
const { User, Transaction } = require('../../database');
const { today, addDays } = require('../../utils/dates');
const { toCents, centsToNumber } = require('../../utils/money');
const { appUrl, isTest } = require('../../config/env');
const email = require('../email/email.service');
const templates = require('../email/email.templates');
const { generateDue } = require('../recurrences/recurrences.service');
const { upcomingInvoices } = require('../credit-cards/credit-cards.service');

/** Hora atual em São Paulo (0–23) */
const hourInBrazil = () =>
  Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hour12: false }).format(new Date()));

/** O que vence hoje ou amanhã e ainda não foi pago: contas avulsas e faturas de cartão */
const dueSoonFor = async (userId, ref = today()) => {
  const until = addDays(ref, 1);
  const [transactions, invoices] = await Promise.all([
    Transaction.findAll({
      where: { userId, type: 'expense', status: 'pending', creditCardId: null, dueDate: { [Op.between]: [ref, until] } },
      order: [['dueDate', 'ASC']],
    }),
    upcomingInvoices(userId, until),
  ]);

  return [
    ...transactions.map((t) => ({ description: t.description, amount: centsToNumber(toCents(t.amount)), dueDate: t.dueDate })),
    ...invoices
      .filter((invoice) => invoice.dueDate >= ref)
      .map((invoice) => ({ description: `Fatura ${invoice.creditCard.name}`, amount: invoice.total, dueDate: invoice.dueDate })),
  ].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
};

/**
 * Manda no máximo um lembrete por dia para cada pessoa, a partir das 8h.
 * Antes, lança as despesas recorrentes do período para elas entrarem no lembrete.
 */
const runOnce = async ({ force = false } = {}) => {
  if (!force && hourInBrazil() < 8) return { sent: 0 };
  const ref = today();

  await generateDue();

  const users = await User.findAll({
    where: {
      status: 'active',
      notifyDueDates: true,
      [Op.or]: [{ lastReminderOn: null }, { lastReminderOn: { [Op.lt]: ref } }],
    },
  });

  let sent = 0;
  for (const user of users) {
    const items = await dueSoonFor(user.id, ref);
    if (items.length) {
      const message = templates.dueReminder({ name: user.name, items, url: `${appUrl}/app` });
      if (await email.send({ to: { email: user.email, name: user.name }, ...message })) sent += 1;
    }
    await user.update({ lastReminderOn: ref });
  }
  return { sent };
};

/**
 * Roda de hora em hora enquanto a API estiver ligada.
 * No plano gratuito do Render a API dorme sem acesso; ao acordar, a verificação roda de novo.
 */
const start = () => {
  if (isTest) return;
  const tick = () => runOnce().catch((err) => console.error('Lembretes:', err.message));
  setTimeout(tick, 30 * 1000).unref();
  setInterval(tick, 60 * 60 * 1000).unref();
};

module.exports = { runOnce, start, dueSoonFor };
