const { fn, col, literal } = require('sequelize');
const { sequelize, FinancialGoal, GoalContribution } = require('../../database');
const AppError = require('../../utils/AppError');
const { findOwned } = require('../../utils/ownership');
const { toCents, centsToNumber } = require('../../utils/money');
const { today } = require('../../utils/dates');

/** Valor guardado em cada meta: aportes − retiradas. */
const savedByGoal = async (goalIds, transaction) => {
  if (!goalIds.length) return new Map();
  const rows = await GoalContribution.findAll({
    attributes: ['goalId', [fn('SUM', literal(`CASE WHEN type = 'deposit' THEN amount ELSE -amount END`)), 'saved'], [fn('COUNT', col('id')), 'count']],
    where: { goalId: goalIds },
    group: ['goalId'],
    raw: true,
    transaction,
  });
  return new Map(rows.map((r) => [r.goalId, { saved: toCents(r.saved), count: Number(r.count) }]));
};

const monthsBetween = (from, to) => {
  const [y1, m1] = from.split('-').map(Number);
  const [y2, m2] = to.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
};

// RN064: progresso calculado automaticamente; RN065: a barra nunca passa de 100%
const serialize = (goal, info = { saved: 0, count: 0 }) => {
  const target = toCents(goal.targetAmount);
  const saved = info.saved;
  const remaining = Math.max(target - saved, 0);
  const ratio = target ? saved / target : 0;

  // Quanto guardar por mês para chegar no prazo
  let monthlyNeeded = null;
  if (goal.deadline && remaining > 0 && goal.status === 'active') {
    const months = Math.max(monthsBetween(today(), goal.deadline), 1);
    monthlyNeeded = centsToNumber(Math.ceil(remaining / months));
  }

  return {
    id: goal.id,
    name: goal.name,
    description: goal.description,
    targetAmount: centsToNumber(target),
    savedAmount: centsToNumber(saved),
    remainingAmount: centsToNumber(remaining),
    progress: Math.round(ratio * 1000) / 10, // valor real, pode passar de 100
    progressDisplay: Math.min(Math.round(ratio * 1000) / 10, 100),
    startDate: goal.startDate,
    deadline: goal.deadline,
    overdue: Boolean(goal.deadline && goal.deadline < today() && goal.status === 'active'),
    monthlyNeeded,
    color: goal.color,
    status: goal.status,
    contributions: info.count,
    createdAt: goal.createdAt,
  };
};

const list = async (userId, { status }) => {
  const where = { userId };
  if (status !== 'all') where.status = status;
  const goals = await FinancialGoal.findAll({ where, order: [['createdAt', 'ASC']] });
  const saved = await savedByGoal(goals.map((g) => g.id));
  return goals.map((g) => serialize(g, saved.get(g.id)));
};

const get = async (userId, id) => {
  const goal = await findOwned(FinancialGoal, id, userId, { notFoundMessage: 'Meta não encontrada.' });
  const saved = await savedByGoal([id]);
  return serialize(goal, saved.get(id));
};

const create = async (userId, data) => serialize(await FinancialGoal.create({ ...data, userId }));

/** RN067: meta que alcança o valor vira "concluída"; se uma retirada a deixar abaixo, volta a "ativa". */
const syncStatus = async (goal, transaction) => {
  if (goal.status === 'archived') return;
  const info = (await savedByGoal([goal.id], transaction)).get(goal.id) || { saved: 0 };
  const reached = info.saved >= toCents(goal.targetAmount);
  const next = reached ? 'completed' : 'active';
  if (goal.status !== next) await goal.update({ status: next }, { transaction });
};

const update = async (userId, id, data) => {
  const goal = await findOwned(FinancialGoal, id, userId, { notFoundMessage: 'Meta não encontrada.' });
  await sequelize.transaction(async (transaction) => {
    await goal.update(data, { transaction });
    await syncStatus(goal, transaction);
  });
  return get(userId, id);
};

// "Excluir" uma meta = arquivar, para não perder o histórico de aportes
const archive = async (userId, id) => {
  const goal = await findOwned(FinancialGoal, id, userId, { notFoundMessage: 'Meta não encontrada.' });
  await goal.update({ status: 'archived' });
  return get(userId, id);
};

const addContribution = async (userId, id, data) => {
  await sequelize.transaction(async (transaction) => {
    const goal = await FinancialGoal.findOne({ where: { id, userId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!goal) throw AppError.notFound('Meta não encontrada.');
    if (goal.status === 'archived') throw AppError.conflict('Reative a meta antes de movimentá-la.', 'GOAL_ARCHIVED');

    if (data.type === 'withdrawal') {
      const info = (await savedByGoal([id], transaction)).get(id) || { saved: 0 };
      if (toCents(data.amount) > info.saved) {
        throw new AppError('Não dá para retirar mais do que está guardado na meta.', 422, 'VALIDATION_ERROR', [
          { field: 'amount', message: `Disponível: R$ ${centsToNumber(info.saved).toFixed(2).replace('.', ',')}` },
        ]);
      }
    }

    await GoalContribution.create({ ...data, goalId: id }, { transaction });
    await syncStatus(goal, transaction);
  });

  return get(userId, id);
};

// RN068: histórico próprio de aportes e retiradas
const history = async (userId, id) => {
  await findOwned(FinancialGoal, id, userId, { notFoundMessage: 'Meta não encontrada.' });
  const rows = await GoalContribution.findAll({
    where: { goalId: id },
    order: [
      ['movementDate', 'DESC'],
      ['createdAt', 'DESC'],
    ],
  });
  return rows.map((c) => ({
    id: c.id,
    type: c.type,
    amount: centsToNumber(toCents(c.amount)),
    movementDate: c.movementDate,
    description: c.description,
  }));
};

module.exports = { list, get, create, update, archive, addContribution, history };
