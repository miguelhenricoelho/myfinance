const { Router } = require('express');
const controller = require('./transfers.controller');
const validate = require('../../middlewares/validate.middleware');
const { validateId } = require('../../middlewares/params.middleware');
const { createTransferSchema, listTransfersSchema } = require('./transfers.validator');

const router = Router();

router.param('id', validateId);

router.get('/', validate(listTransfersSchema, 'query'), controller.list);
router.post('/', validate(createTransferSchema), controller.create);
router.get('/:id', controller.get);
router.delete('/:id', controller.cancel);

module.exports = router;
