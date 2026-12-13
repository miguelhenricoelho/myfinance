const AppError = require('../utils/AppError');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Usado com router.param('id', validateId): um ID mal formado vira 404, sem chegar ao banco
const validateId = (req, res, next, id) => {
  if (!UUID_RE.test(id)) return next(AppError.notFound());
  return next();
};

module.exports = { validateId };
