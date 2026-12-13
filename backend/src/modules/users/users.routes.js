const { Router } = require('express');
const controller = require('./users.controller');
const validate = require('../../middlewares/validate.middleware');
const { updateProfileSchema, changePasswordSchema } = require('./users.validator');

const router = Router();

router.get('/profile', controller.getProfile);
router.put('/profile', validate(updateProfileSchema), controller.updateProfile);
router.put('/password', validate(changePasswordSchema), controller.changePassword);

module.exports = router;
