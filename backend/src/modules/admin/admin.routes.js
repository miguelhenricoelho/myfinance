const { Router } = require('express');
const controller = require('./admin.controller');
const validate = require('../../middlewares/validate.middleware');
const { authorize } = require('../../middlewares/auth.middleware');
const { validateId } = require('../../middlewares/params.middleware');
const schemas = require('./admin.validator');

const router = Router();
router.param('id', validateId);

// Tudo aqui é só para o perfil administrador
router.use(authorize('admin'));

router.get('/stats', controller.stats);
router.get('/users', validate(schemas.listUsersSchema, 'query'), controller.listUsers);
router.patch('/users/:id/status', validate(schemas.userStatusSchema), controller.setUserStatus);
router.get('/categories', controller.listCategories);
router.post('/categories', validate(schemas.createCategorySchema), controller.createCategory);
router.put('/categories/:id', validate(schemas.updateCategorySchema), controller.updateCategory);

module.exports = router;
