const bcrypt = require('bcrypt');
const { User } = require('../../database');
const AppError = require('../../utils/AppError');
const { bcryptRounds } = require('../../config/env');
const { signToken } = require('./auth.token');

// Hash usado quando o e-mail não existe, para o login levar o mesmo tempo nos dois casos
const DUMMY_HASH = bcrypt.hashSync('myfinance-dummy-password', 10);

const buildSession = (user) => ({ token: signToken(user), user: user.toPublicJSON() });

const register = async ({ name, email, password, phone, birthDate }) => {
  // RN001: e-mail único
  const exists = await User.count({ where: { email } });
  if (exists) throw AppError.conflict('Já existe uma conta com este e-mail.', 'EMAIL_IN_USE');

  // RN003: a senha é guardada apenas como hash
  const passwordHash = await bcrypt.hash(password, bcryptRounds);

  const user = await User.create({ name, email, passwordHash, phone, birthDate, role: 'user' });
  return buildSession(user);
};

const login = async ({ email, password }) => {
  const user = await User.scope('withPassword').findOne({ where: { email } });
  const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  // Mesma mensagem para e-mail inexistente e senha errada: não revela quais e-mails existem
  if (!user || !passwordOk) {
    throw new AppError('E-mail ou senha incorretos.', 401, 'INVALID_CREDENTIALS');
  }

  // RN007: usuário desativado não faz login
  if (!user.isActive()) {
    throw AppError.forbidden('Esta conta está desativada. Fale com o suporte.', 'ACCOUNT_INACTIVE');
  }

  await user.update({ lastLoginAt: new Date() });
  return buildSession(user);
};

module.exports = { register, login };
