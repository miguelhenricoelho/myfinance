const { Router } = require('express');
const controller = require('./categories.controller');
const validate = require('../../middlewares/validate.middleware');
const { validateId } = require('../../middlewares/params.middleware');
const { createCategorySchema, updateCategorySchema, listCategoriesSchema } = require('./categories.validator');

const router = Router();

router.param('id', validateId);

router.get('/', validate(listCategoriesSchema, 'query'), controller.list);
router.post('/', validate(createCategorySchema), controller.create);
router.put('/:id', validate(updateCategorySchema), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
