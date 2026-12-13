const { Router } = require('express');
const controller = require('./transactions.controller');
const validate = require('../../middlewares/validate.middleware');
const { validateId } = require('../../middlewares/params.middleware');
const {
  createTransactionSchema,
  updateTransactionSchema,
  settleSchema,
  listTransactionsSchema,
} = require('./transactions.validator');

const router = Router();

router.param('id', validateId);

router.get('/', validate(listTransactionsSchema, 'query'), controller.list);
router.post('/', validate(createTransactionSchema), controller.create);
router.get('/:id', controller.get);
router.put('/:id', validate(updateTransactionSchema), controller.update);
router.delete('/:id', controller.remove);
router.patch('/:id/pay', validate(settleSchema), controller.pay);
router.patch('/:id/receive', validate(settleSchema), controller.receive);
router.patch('/:id/cancel', controller.cancel);

module.exports = router;
