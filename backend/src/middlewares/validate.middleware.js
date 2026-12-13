const AppError = require('../utils/AppError');

/**
 * Valida req[source] com um schema do Zod e substitui pelos dados já tratados.
 * Campos que não estão no schema são descartados.
 */
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new AppError('Confira os dados enviados.', 422, 'VALIDATION_ERROR', details));
  }

  if (source === 'body') req.body = result.data;
  else req.validated = { ...req.validated, [source]: result.data };
  return next();
};

module.exports = validate;
