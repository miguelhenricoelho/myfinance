const { Router } = require('express');
const controller = require('./auth.controller');
const validate = require('../../middlewares/validate.middleware');
const { authenticate } = require('../../middlewares/auth.middleware');
const { loginLimiter, registerLimiter, emailLimiter } = require('../../middlewares/rate-limit.middleware');
const {
  registerSchema,
  loginSchema,
  tokenSchema,
  emailOnlySchema,
  resetPasswordSchema,
} = require('./auth.validator');

const router = Router();

router.post('/register', registerLimiter, validate(registerSchema), controller.register);
router.post('/login', loginLimiter, validate(loginSchema), controller.login);
router.get('/me', authenticate, controller.me);

// Confirmação do cadastro pelo link enviado por e-mail
router.post('/verify-email', emailLimiter, validate(tokenSchema), controller.verifyEmail);
router.post('/resend-verification', emailLimiter, validate(emailOnlySchema), controller.resendVerification);

// Recuperação de senha
router.post('/forgot-password', emailLimiter, validate(emailOnlySchema), controller.forgotPassword);
router.post('/reset-password', emailLimiter, validate(resetPasswordSchema), controller.resetPassword);

module.exports = router;
