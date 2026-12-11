const { Router } = require('express');
const controller = require('./accounts.controller');
const validate = require('../../middlewares/validate.middleware');
const { validateId } = require('../../middlewares/params.middleware');
const { createAccountSchema, updateAccountSchema, listAccountsSchema } = require('./accounts.validator');

const router = Router();

router.param('id', validateId);

router.get('/', validate(listAccountsSchema, 'query'), controller.list);
router.post('/', validate(createAccountSchema), controller.create);
router.get('/:id', controller.get);
router.put('/:id', validate(updateAccountSchema), controller.update);
router.delete('/:id', controller.remove);
router.get('/:id/balance', controller.balance);
router.get('/:id/movements', controller.movements);

module.exports = router;
