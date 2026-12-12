const { Router } = require('express');
const controller = require('./budgets.controller');
const validate = require('../../middlewares/validate.middleware');
const { validateId } = require('../../middlewares/params.middleware');
const { createBudgetSchema, updateBudgetSchema, listBudgetsSchema } = require('./budgets.validator');

const router = Router();

router.param('id', validateId);

router.get('/', validate(listBudgetsSchema, 'query'), controller.list);
router.post('/', validate(createBudgetSchema), controller.create);
router.get('/:id', controller.get);
router.put('/:id', validate(updateBudgetSchema), controller.update);
router.delete('/:id', controller.remove);
router.get('/:id/progress', controller.progress);

module.exports = router;
