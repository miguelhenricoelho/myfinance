const { Router } = require('express');
const controller = require('./dashboard.controller');
const validate = require('../../middlewares/validate.middleware');
const { monthSchema, seriesSchema, limitSchema } = require('./dashboard.validator');

const router = Router();

router.get('/summary', validate(monthSchema, 'query'), controller.summary);
router.get('/monthly-comparison', validate(seriesSchema, 'query'), controller.monthlyComparison);
router.get('/expenses-by-category', validate(monthSchema, 'query'), controller.expensesByCategory);
router.get('/cash-flow', validate(seriesSchema, 'query'), controller.cashFlow);
router.get('/recent-transactions', validate(limitSchema, 'query'), controller.recentTransactions);
router.get('/onboarding', controller.onboarding);
router.get('/upcoming', validate(limitSchema, 'query'), controller.upcoming);

module.exports = router;
