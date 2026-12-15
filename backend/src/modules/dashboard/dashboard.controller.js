const { generateDue } = require('../recurrences/recurrences.service');
const service = require('./dashboard.service');

// RN008: tudo é calculado com o usuário do token
const summary = async (req, res) => {
  await generateDue(req.user.id);
  res.json(await service.summary(req.user.id, req.validated.query));
};
const monthlyComparison = async (req, res) => res.json({ items: await service.monthlyComparison(req.user.id, req.validated.query) });
const expensesByCategory = async (req, res) => res.json(await service.expensesByCategory(req.user.id, req.validated.query));
const cashFlow = async (req, res) => res.json({ items: await service.balanceEvolution(req.user.id, req.validated.query) });
const recentTransactions = async (req, res) => res.json({ items: await service.recentMovements(req.user.id, req.validated.query) });
const upcoming = async (req, res) => res.json({ items: await service.upcoming(req.user.id, req.validated.query) });

const onboarding = async (req, res) => res.json(await service.onboarding(req.user.id));

module.exports = { onboarding, summary, monthlyComparison, expensesByCategory, cashFlow, recentTransactions, upcoming };
