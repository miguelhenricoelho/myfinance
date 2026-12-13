/**
 * Erro esperado da aplicação: vira uma resposta HTTP com status e código próprios.
 * Erros que não são AppError são tratados como falha interna (500).
 */
class AppError extends Error {
  constructor(message, statusCode = 400, code = 'BAD_REQUEST', details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static unauthorized(message = 'Autenticação necessária.') {
    return new AppError(message, 401, 'UNAUTHORIZED');
  }

  static forbidden(message = 'Você não tem permissão para esta ação.', code = 'FORBIDDEN') {
    return new AppError(message, 403, code);
  }

  static notFound(message = 'Recurso não encontrado.') {
    return new AppError(message, 404, 'NOT_FOUND');
  }

  static conflict(message, code = 'CONFLICT') {
    return new AppError(message, 409, code);
  }
}

module.exports = AppError;
