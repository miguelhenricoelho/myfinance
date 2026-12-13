const service = require('./reports.service');

const income = async (req, res) => res.json(await service.transactionsReport(req.user.id, 'income', req.validated.query));
const expenses = async (req, res) => res.json(await service.transactionsReport(req.user.id, 'expense', req.validated.query));
const cashFlow = async (req, res) => res.json(await service.cashFlow(req.user.id, req.validated.query));

const exportCsv = async (req, res) => {
  const { filename, content } = await service.exportCsv(req.user.id, req.validated.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(content);
};

module.exports = { income, expenses, cashFlow, exportCsv };
