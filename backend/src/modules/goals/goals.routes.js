const { Router } = require('express');
const controller = require('./goals.controller');
const validate = require('../../middlewares/validate.middleware');
const { validateId } = require('../../middlewares/params.middleware');
const { createGoalSchema, updateGoalSchema, contributionSchema, listGoalsSchema } = require('./goals.validator');

const router = Router();

router.param('id', validateId);

router.get('/', validate(listGoalsSchema, 'query'), controller.list);
router.post('/', validate(createGoalSchema), controller.create);
router.get('/:id', controller.get);
router.put('/:id', validate(updateGoalSchema), controller.update);
router.delete('/:id', controller.archive);
router.post('/:id/contributions', validate(contributionSchema), controller.addContribution);
router.get('/:id/history', controller.history);

module.exports = router;
