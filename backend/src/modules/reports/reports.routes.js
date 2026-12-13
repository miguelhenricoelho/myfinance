const { Router } = require('express');
const controller = require('./reports.controller');
const validate = require('../../middlewares/validate.middleware');
const { filtersSchema, exportSchema } = require('./reports.validator');

const router = Router();

router.get('/income', validate(filtersSchema, 'query'), controller.income);
router.get('/expenses', validate(filtersSchema, 'query'), controller.expenses);
router.get('/cash-flow', validate(filtersSchema, 'query'), controller.cashFlow);
router.get('/export/csv', validate(exportSchema, 'query'), controller.exportCsv);

module.exports = router;
