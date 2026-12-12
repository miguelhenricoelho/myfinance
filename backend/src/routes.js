const { Router } = require('express');
const { sequelize } = require('./database');
const { authenticate } = require('./middlewares/auth.middleware');
const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/users/users.routes');
const accountRoutes = require('./modules/accounts/accounts.routes');
const categoryRoutes = require('./modules/categories/categories.routes');
const transactionRoutes = require('./modules/transactions/transactions.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const reportRoutes = require('./modules/reports/reports.routes');
const transferRoutes = require('./modules/transfers/transfers.routes');
const goalRoutes = require('./modules/goals/goals.routes');
const budgetRoutes = require('./modules/budgets/budgets.routes');

const router = Router();

// Confirma que a API está no ar e que a conexão com o PostgreSQL funciona
router.get('/health', async (req, res) => {
  let database = 'ok';
  try {
    await sequelize.authenticate();
  } catch {
    database = 'unavailable';
  }

  res.status(database === 'ok' ? 200 : 503).json({
    status: database === 'ok' ? 'ok' : 'degraded',
    database,
    uptime: Math.round(process.uptime()),
  });
});

router.use('/auth', authRoutes);

// RN005: daqui para baixo, tudo exige autenticação
router.use('/users', authenticate, userRoutes);
router.use('/accounts', authenticate, accountRoutes);
router.use('/categories', authenticate, categoryRoutes);
router.use('/transactions', authenticate, transactionRoutes);
router.use('/dashboard', authenticate, dashboardRoutes);
router.use('/reports', authenticate, reportRoutes);
router.use('/transfers', authenticate, transferRoutes);
router.use('/goals', authenticate, goalRoutes);
router.use('/budgets', authenticate, budgetRoutes);

module.exports = router;
