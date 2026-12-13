const { User } = require('../database');
const AppError = require('../utils/AppError');
const { verifyToken } = require('../modules/auth/auth.token');

/**
 * RN005: bloqueia quem não está autenticado.
 * RN007: um token emitido antes da desativação também deixa de valer.
 * Depois deste middleware, req.user é sempre o usuário dono da requisição (RN006).
 */
const authenticate = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw AppError.unauthorized();
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    const expired = err.name === 'TokenExpiredError';
    throw new AppError(
      expired ? 'Sua sessão expirou. Entre novamente.' : 'Sessão inválida. Entre novamente.',
      401,
      expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
    );
  }

  const user = await User.findByPk(payload.sub);
  if (!user) throw AppError.unauthorized('Sessão inválida. Entre novamente.');
  if (!user.isActive()) throw AppError.forbidden('Esta conta está desativada.', 'ACCOUNT_INACTIVE');

  req.user = user;
  return next();
};

// Restringe a rota a determinados perfis (ex.: authorize('admin'))
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) throw AppError.forbidden();
  return next();
};

module.exports = { authenticate, authorize };
