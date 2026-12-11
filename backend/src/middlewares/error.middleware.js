const { UniqueConstraintError, ValidationError, ForeignKeyConstraintError } = require('sequelize');
const AppError = require('../utils/AppError');
const { isProduction, isTest } = require('../config/env');

const notFoundHandler = (req, res) => {
  res.status(404).json({
    error: { code: 'ROUTE_NOT_FOUND', message: `Rota ${req.method} ${req.originalUrl} não existe.` },
  });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: { code: err.code, message: err.message, ...(err.details && { details: err.details }) },
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'JSON inválido no corpo da requisição.' } });
  }

  if (err instanceof UniqueConstraintError) {
    return res.status(409).json({ error: { code: 'CONFLICT', message: 'Já existe um registro com esses dados.' } });
  }

  if (err instanceof ForeignKeyConstraintError) {
    return res.status(409).json({ error: { code: 'REFERENCE_ERROR', message: 'Registro relacionado não encontrado ou em uso.' } });
  }

  if (err instanceof ValidationError) {
    return res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Confira os dados enviados.',
        details: err.errors.map((e) => ({ field: e.path, message: e.message })),
      },
    });
  }

  if (!isTest) console.error(err);

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Algo deu errado do nosso lado. Tente novamente em instantes.',
      ...(!isProduction && { debug: err.message }),
    },
  });
};

module.exports = { notFoundHandler, errorHandler };
