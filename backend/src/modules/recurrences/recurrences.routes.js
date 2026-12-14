const { Router } = require('express');
const controller = require('./recurrences.controller');
const validate = require('../../middlewares/validate.middleware');
const { validateId } = require('../../middlewares/params.middleware');
const { createRecurrenceSchema, updateRecurrenceSchema, listRecurrencesSchema } = require('./recurrences.validator');

const router = Router();
router.param('id', validateId);

router.get('/', validate(listRecurrencesSchema, 'query'), controller.list);
router.post('/', validate(createRecurrenceSchema), controller.create);
router.get('/:id', controller.get);
router.put('/:id', validate(updateRecurrenceSchema), controller.update);
router.patch('/:id/pause', controller.pause);
router.patch('/:id/resume', controller.resume);
// Encerrar a recorrência (os lançamentos já criados continuam)
router.delete('/:id', controller.end);

module.exports = router;
