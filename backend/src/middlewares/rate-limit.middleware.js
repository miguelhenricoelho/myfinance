const { rateLimit } = require('express-rate-limit');
const { isTest } = require('../config/env');

const message = (text) => ({ error: { code: 'TOO_MANY_REQUESTS', message: text } });

// Endpoints sensíveis (seção 7.4 do briefing): limita tentativas por IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: message('Muitas tentativas de login. Aguarde 15 minutos e tente de novo.'),
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: isTest ? 1000 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('Muitos cadastros a partir deste endereço. Tente mais tarde.'),
});

// Links por e-mail: evita usar o MyFinance para mandar spam ou adivinhar tokens
const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('Muitos pedidos seguidos. Aguarde alguns minutos e tente de novo.'),
});

module.exports = { loginLimiter, registerLimiter, emailLimiter };
