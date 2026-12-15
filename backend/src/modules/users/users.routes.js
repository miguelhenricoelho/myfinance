const { Router } = require('express');
const controller = require('./users.controller');
const validate = require('../../middlewares/validate.middleware');
const { emailLimiter } = require('../../middlewares/rate-limit.middleware');
const { updateProfileSchema, changePasswordSchema, changeEmailSchema, deleteAccountSchema } = require('./users.validator');

const router = Router();

router.get('/profile', controller.getProfile);
router.put('/profile', validate(updateProfileSchema), controller.updateProfile);
router.put('/password', validate(changePasswordSchema), controller.changePassword);
router.put('/email', emailLimiter, validate(changeEmailSchema), controller.changeEmail);
// LGPD: baixar os próprios dados e excluir a conta
router.get('/export', controller.exportData);
router.delete('/account', validate(deleteAccountSchema), controller.deleteAccount);

module.exports = router;
