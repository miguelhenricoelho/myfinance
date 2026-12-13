const AppError = require('./AppError');

/**
 * RN006: busca um registro sempre junto com o dono.
 * Registro de outro usuário responde 404, como se não existisse,
 * para não confirmar que aquele ID existe.
 */
const findOwned = async (Model, id, userId, options = {}) => {
  const record = await Model.findOne({ ...options, where: { ...(options.where || {}), id, userId } });
  if (!record) throw AppError.notFound(options.notFoundMessage || 'Registro não encontrado.');
  return record;
};

module.exports = { findOwned };
