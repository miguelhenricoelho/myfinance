const { Op } = require('sequelize');
const { sequelize, RecurringExpense, Transaction, Account, Category } = require('../../database');
const AppError = require('../../utils/AppError');
const { findOwned } = require('../../utils/ownership');
const { toCents, centsToNumber } = require('../../utils/money');
const { today, shiftMonth, dateFor, parts, addDays } = require('../../utils/dates');
const { visibleTo } = require('../categories/categories.service');

// Quantos meses cada frequência anda (a semanal é tratada à parte)
const STEP_MONTHS = { monthly: 1, bimonthly: 2, quarterly: 3, semiannual: 6, annual: 12 };

// As ocorrências são lançadas com 30 dias de antecedência: assim a conta do mês seguinte já aparece em "a vencer"
const HORIZON_DAYS = 30;

const fieldError = (field, message) => new AppError(message, 422, 'VALIDATION_ERROR', [{ field, message }]);

/* ---------- Calendário da recorrência ---------- */

/** k-ésima data da série (k = 0, 1, 2…) */
const occurrenceAt = (rec, k) => {
  if (rec.frequency === 'weekly') return addDays(rec.startDate, 7 * k);
  const start = parts(rec.startDate);
  const { year, month } = shiftMonth(start.year, start.month, k * STEP_MONTHS[rec.frequency]);
  return dateFor(year, month, rec.dueDay || start.day);
};

/** Primeira data da série que é igual ou posterior a "from" (ou estritamente posterior, com strict). */
const firstOnOrAfter = (rec, from, strict = false) => {
  for (let k = 0; k < 5000; k += 1) {
    const date = occurrenceAt(rec, k);
    if (date < rec.startDate) continue;
    if (strict ? date > from : date >= from) return date;
  }
  return null;
};

const withinEnd = (rec, date) => date && (!rec.endDate || date <= rec.endDate);

/** Próximas datas para mostrar na tela ("visualizar próximas ocorrências") */
const preview = (rec, count = 4) => {
  const dates = [];
  let cursor = rec.nextOccurrence;
  while (cursor && withinEnd(rec, cursor) && dates.length < count) {
    dates.push(cursor);
    cursor = firstOnOrAfter(rec, cursor, true);
  }
  return dates;
};

/* ---------- Geração dos lançamentos ---------- */

/**
 * RN040: lança as ocorrências que já chegaram no horizonte.
 * RN041: a recorrência fica travada (FOR UPDATE) e cada data é conferida antes de criar;
 * o índice único (recorrência + data) é a segunda barreira contra duplicidade.
 */
const generateFor = async (recurrenceId, horizon) => {
  await sequelize.transaction(async (transaction) => {
    const rec = await RecurringExpense.findByPk(recurrenceId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!rec || rec.status !== 'active') return;

    let next = rec.nextOccurrence;
    while (next && next <= horizon && withinEnd(rec, next)) {
      const exists = await Transaction.count({ where: { recurrenceId: rec.id, competenceDate: next }, transaction });
      if (!exists) {
        await Transaction.create(
          {
            userId: rec.userId,
            accountId: rec.accountId,
            categoryId: rec.categoryId,
            recurrenceId: rec.id,
            type: 'expense',
            description: rec.description,
            amount: rec.amount,
            competenceDate: next,
            dueDate: next,
            status: 'pending',
          },
          { transaction },
        );
      }
      next = firstOnOrAfter(rec, next, true);
    }

    const ended = !withinEnd(rec, next);
    await rec.update({ nextOccurrence: ended ? null : next, status: ended ? 'ended' : rec.status }, { transaction });
  });
};

/** Gera o que estiver pendente para um usuário (ou para todos, quando userId é omitido). */
const generateDue = async (userId) => {
  const horizon = addDays(today(), HORIZON_DAYS);
  const due = await RecurringExpense.findAll({
    attributes: ['id'],
    where: { status: 'active', nextOccurrence: { [Op.lte]: horizon }, ...(userId && { userId }) },
  });
  for (const rec of due) await generateFor(rec.id, horizon);
};

/* ---------- Leitura ---------- */

const include = [
  { model: Account, as: 'account', attributes: ['id', 'name'] },
  { model: Category, as: 'category', attributes: ['id', 'name', 'color', 'icon'] },
];

const serialize = (rec, generated = 0) => ({
  id: rec.id,
  description: rec.description,
  amount: centsToNumber(toCents(rec.amount)),
  frequency: rec.frequency,
  startDate: rec.startDate,
  endDate: rec.endDate,
  dueDay: rec.dueDay,
  nextOccurrence: rec.nextOccurrence,
  status: rec.status,
  upcoming: rec.status === 'active' ? preview(rec) : [],
  generated,
  account: rec.account ? { id: rec.account.id, name: rec.account.name } : null,
  category: rec.category ? { id: rec.category.id, name: rec.category.name, color: rec.category.color, icon: rec.category.icon } : null,
  createdAt: rec.createdAt,
});

const countGenerated = async (ids) => {
  if (!ids.length) return new Map();
  const rows = await Transaction.findAll({
    attributes: ['recurrenceId', [sequelize.fn('COUNT', sequelize.col('id')), 'total']],
    where: { recurrenceId: ids },
    group: ['recurrenceId'],
    raw: true,
  });
  return new Map(rows.map((r) => [r.recurrenceId, Number(r.total)]));
};

// Valor mensal aproximado de cada frequência, para o resumo "quanto as recorrências custam por mês"
const MONTHLY_FACTOR = { weekly: 52 / 12, monthly: 1, bimonthly: 1 / 2, quarterly: 1 / 3, semiannual: 1 / 6, annual: 1 / 12 };

const list = async (userId, { status }) => {
  await generateDue(userId);

  const where = { userId };
  if (status !== 'all') where.status = status;
  const rows = await RecurringExpense.findAll({ where, include, order: [['status', 'ASC'], ['nextOccurrence', 'ASC'], ['createdAt', 'DESC']] });
  const generated = await countGenerated(rows.map((r) => r.id));

  const active = rows.filter((r) => r.status === 'active');
  const monthlyCents = active.reduce((sum, r) => sum + Math.round(toCents(r.amount) * MONTHLY_FACTOR[r.frequency]), 0);

  return {
    items: rows.map((r) => serialize(r, generated.get(r.id) || 0)),
    summary: { active: active.length, monthlyEstimate: centsToNumber(monthlyCents) },
  };
};

const get = async (userId, id) => {
  const rec = await findOwned(RecurringExpense, id, userId, { include, notFoundMessage: 'Recorrência não encontrada.' });
  const generated = await countGenerated([id]);
  return serialize(rec, generated.get(id) || 0);
};

/* ---------- Escrita ---------- */

const ensureLinks = async (userId, { accountId, categoryId }) => {
  if (accountId) {
    const account = await Account.findOne({ where: { id: accountId, userId } });
    if (!account) throw fieldError('accountId', 'Conta não encontrada.');
    if (account.status !== 'active') throw fieldError('accountId', 'Esta conta está desativada.');
  }
  if (categoryId) {
    const category = await Category.findOne({ where: { id: categoryId, ...visibleTo(userId) } });
    if (!category) throw fieldError('categoryId', 'Categoria não encontrada.');
    if (category.type !== 'expense') throw fieldError('categoryId', 'Escolha uma categoria de despesa.');
    if (category.status !== 'active') throw fieldError('categoryId', 'Esta categoria está desativada.');
  }
};

const create = async (userId, data) => {
  await ensureLinks(userId, data);

  const draft = { ...data, dueDay: data.frequency === 'weekly' ? null : data.dueDay || parts(data.startDate).day };
  const nextOccurrence = firstOnOrAfter(draft, data.startDate);
  if (!withinEnd(draft, nextOccurrence)) {
    throw fieldError('endDate', 'Com essas datas não há nenhuma ocorrência. Aumente a data final.');
  }

  const rec = await RecurringExpense.create({ ...draft, userId, nextOccurrence, status: 'active' });
  await generateDue(userId);
  return get(userId, rec.id);
};

/**
 * RN044: a alteração vale para as próximas ocorrências. Com applyToPending,
 * também atualiza as ocorrências já lançadas, ainda pendentes, de hoje em diante.
 */
const update = async (userId, id, { applyToPending, ...data }) => {
  const rec = await findOwned(RecurringExpense, id, userId, { notFoundMessage: 'Recorrência não encontrada.' });
  if (rec.status === 'ended') throw AppError.conflict('Esta recorrência foi encerrada e não pode mais ser alterada.', 'RECURRENCE_ENDED');
  await ensureLinks(userId, data);

  if (data.dueDay && rec.frequency === 'weekly') throw fieldError('dueDay', 'Recorrências semanais não têm dia de vencimento.');
  if (data.endDate && data.endDate < rec.startDate) throw fieldError('endDate', 'A data final precisa ser depois do início.');

  let updated = 0;
  await sequelize.transaction(async (transaction) => {
    const changes = { ...data };

    // Mudou o dia: a próxima ocorrência ainda não lançada passa a seguir o dia novo
    if (data.dueDay && data.dueDay !== rec.dueDay && rec.nextOccurrence) {
      const draft = { ...rec.get(), dueDay: data.dueDay };
      const lastGenerated = await Transaction.max('competenceDate', { where: { recurrenceId: id }, transaction });
      changes.nextOccurrence = firstOnOrAfter(draft, lastGenerated ? addDays(lastGenerated, 1) : rec.startDate);
    }

    await rec.update(changes, { transaction });

    if (applyToPending) {
      const fields = {};
      ['description', 'amount', 'accountId', 'categoryId'].forEach((key) => {
        if (data[key] !== undefined) fields[key] = data[key];
      });
      if (Object.keys(fields).length) {
        [updated] = await Transaction.update(fields, {
          where: { recurrenceId: id, status: 'pending', competenceDate: { [Op.gte]: today() } },
          transaction,
        });
      }
    }
  });

  return { ...(await get(userId, id)), updatedOccurrences: updated };
};

// RN043: pausar não apaga o histórico; só para de lançar
const pause = async (userId, id) => {
  const rec = await findOwned(RecurringExpense, id, userId, { notFoundMessage: 'Recorrência não encontrada.' });
  if (rec.status !== 'active') throw AppError.conflict('Só recorrências ativas podem ser pausadas.', 'RECURRENCE_NOT_ACTIVE');
  await rec.update({ status: 'paused' });
  return get(userId, id);
};

// Ao retomar, as datas que passaram durante a pausa não são lançadas: recomeça na próxima a partir de hoje
const resume = async (userId, id) => {
  const rec = await findOwned(RecurringExpense, id, userId, { notFoundMessage: 'Recorrência não encontrada.' });
  if (rec.status !== 'paused') throw AppError.conflict('Só recorrências pausadas podem ser retomadas.', 'RECURRENCE_NOT_PAUSED');

  const lastGenerated = await Transaction.max('competenceDate', { where: { recurrenceId: id } });
  let from = today();
  if (lastGenerated && lastGenerated >= from) from = addDays(lastGenerated, 1);
  const next = firstOnOrAfter(rec, from);

  if (!withinEnd(rec, next)) {
    await rec.update({ status: 'ended', nextOccurrence: null });
  } else {
    await rec.update({ status: 'active', nextOccurrence: next });
    await generateDue(userId);
  }
  return get(userId, id);
};

// Encerrar: para de lançar e guarda a data final; os lançamentos já criados continuam
const end = async (userId, id) => {
  const rec = await findOwned(RecurringExpense, id, userId, { notFoundMessage: 'Recorrência não encontrada.' });
  if (rec.status === 'ended') throw AppError.conflict('Esta recorrência já foi encerrada.', 'RECURRENCE_ENDED');
  const now = today();
  let endDate = rec.endDate && rec.endDate < now ? rec.endDate : now;
  if (endDate < rec.startDate) endDate = rec.startDate;
  await rec.update({ status: 'ended', nextOccurrence: null, endDate });
  return get(userId, id);
};

module.exports = { list, get, create, update, pause, resume, end, generateDue, firstOnOrAfter, occurrenceAt };
