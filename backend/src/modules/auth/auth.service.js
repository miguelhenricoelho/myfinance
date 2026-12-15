const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { Op } = require('sequelize');
const { sequelize, User, EmailVerification, PasswordReset } = require('../../database');
const AppError = require('../../utils/AppError');
const { bcryptRounds, appUrl } = require('../../config/env');
const { signToken } = require('./auth.token');
const email = require('../email/email.service');
const templates = require('../email/email.templates');

// Hash usado quando o e-mail não existe, para o login levar o mesmo tempo nos dois casos
const DUMMY_HASH = bcrypt.hashSync('myfinance-dummy-password', 10);

const HOUR = 60 * 60 * 1000;
const VERIFY_TTL = 24 * HOUR;
const RESET_TTL = HOUR;

const buildSession = (user) => ({ token: signToken(user), user: user.toPublicJSON() });

/* ---------- Tokens dos links ---------- */

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Cria um token novo e invalida os anteriores do mesmo tipo. Devolve o token em texto (só vai no e-mail). */
const issueToken = async (Model, userId, ttl, extra = {}) => {
  const token = crypto.randomBytes(32).toString('base64url');
  await sequelize.transaction(async (transaction) => {
    await Model.update({ usedAt: new Date() }, { where: { userId, usedAt: null }, transaction });
    await Model.create({ userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttl), ...extra }, { transaction });
  });
  return token;
};

/** Consome o token: só vale uma vez e dentro do prazo. */
const consumeToken = async (Model, token, transaction) => {
  const record = await Model.findOne({
    where: { tokenHash: hashToken(String(token)), usedAt: null, expiresAt: { [Op.gt]: new Date() } },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!record) return null;
  await record.update({ usedAt: new Date() }, { transaction });
  return record;
};

const sendVerification = async (user) => {
  const token = await issueToken(EmailVerification, user.id, VERIFY_TTL);
  const message = templates.verifyEmail({ name: user.name, url: `${appUrl}/confirmar-email?token=${token}` });
  await email.send({ to: { email: user.email, name: user.name }, ...message });
};

/* ---------- Cadastro e login ---------- */

const register = async ({ name, email: address, password, phone, birthDate }) => {
  // RN001: e-mail único
  const existing = await User.findOne({ where: { email: address } });
  if (existing) {
    if (existing.isPending()) {
      // Cadastro antigo sem confirmação: manda o link de novo em vez de criar outro
      await sendVerification(existing);
      throw AppError.conflict(
        'Já existe um cadastro com este e-mail esperando confirmação. Enviamos o link de novo.',
        'EMAIL_PENDING',
      );
    }
    throw AppError.conflict('Já existe uma conta com este e-mail.', 'EMAIL_IN_USE');
  }

  // RN003: a senha é guardada apenas como hash
  const passwordHash = await bcrypt.hash(password, bcryptRounds);
  const mustVerify = email.verificationRequired();

  const user = await User.create({
    name,
    email: address,
    passwordHash,
    phone,
    birthDate,
    role: 'user',
    status: mustVerify ? 'pending' : 'active',
    emailVerifiedAt: mustVerify ? null : new Date(),
  });

  // Sem confirmação o cadastro não vira sessão: a pessoa precisa provar que o e-mail é dela
  if (mustVerify) {
    await sendVerification(user);
    return { verificationRequired: true, email: user.email };
  }

  return { verificationRequired: false, ...buildSession(user) };
};

const login = async ({ email: address, password }) => {
  const user = await User.scope('withPassword').findOne({ where: { email: address } });
  const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  // Mesma mensagem para e-mail inexistente e senha errada: não revela quais e-mails existem
  if (!user || !passwordOk) {
    throw new AppError('E-mail ou senha incorretos.', 401, 'INVALID_CREDENTIALS');
  }

  if (user.isPending()) {
    throw AppError.forbidden('Confirme seu e-mail para entrar. Procure a mensagem do MyFinance na sua caixa de entrada.', 'EMAIL_NOT_VERIFIED');
  }

  // RN007: usuário desativado não faz login
  if (!user.isActive()) {
    throw AppError.forbidden('Esta conta está desativada. Fale com o suporte.', 'ACCOUNT_INACTIVE');
  }

  await user.update({ lastLoginAt: new Date() });
  return buildSession(user);
};

/* ---------- Confirmação de e-mail ---------- */

const verifyEmail = async ({ token }) => {
  const user = await sequelize.transaction(async (transaction) => {
    const record = await consumeToken(EmailVerification, token, transaction);
    if (!record) {
      throw new AppError('Este link de confirmação é inválido ou expirou. Peça um novo na tela de login.', 400, 'INVALID_LINK');
    }

    const found = await User.findByPk(record.userId, { transaction, lock: transaction.LOCK.UPDATE });
    // Uma conta desativada pelo administrador não volta a ficar ativa por um link antigo
    if (found.status === 'inactive') throw AppError.forbidden('Esta conta está desativada.', 'ACCOUNT_INACTIVE');

    // Link de troca de e-mail: o endereço novo só vale depois de confirmado
    if (record.newEmail) {
      const taken = await User.findOne({ where: { email: record.newEmail, id: { [Op.ne]: found.id } }, transaction });
      if (taken) throw AppError.conflict('Este e-mail passou a ser usado por outra conta.', 'EMAIL_IN_USE');
      await found.update({ email: record.newEmail, emailVerifiedAt: new Date() }, { transaction });
      found.changedEmail = true;
      return found;
    }

    await found.update({ status: 'active', emailVerifiedAt: found.emailVerifiedAt || new Date(), lastLoginAt: new Date() }, { transaction });
    return found;
  });

  // Confirmou: já entra no app (emailChanged diferencia a troca de e-mail do cadastro)
  return { ...buildSession(user), emailChanged: Boolean(user.changedEmail) };
};

// Sempre responde igual, exista o e-mail ou não (não revela quem tem conta)
const resendVerification = async ({ email: address }) => {
  const user = await User.findOne({ where: { email: address } });
  if (user?.isPending()) await sendVerification(user);
  return { message: 'Se houver um cadastro pendente com este e-mail, enviamos um novo link.' };
};

/* ---------- Recuperação de senha ---------- */

const forgotPassword = async ({ email: address }) => {
  const user = await User.findOne({ where: { email: address } });

  if (user && user.status !== 'inactive') {
    const token = await issueToken(PasswordReset, user.id, RESET_TTL);
    const message = templates.resetPassword({ name: user.name, url: `${appUrl}/redefinir-senha?token=${token}` });
    await email.send({ to: { email: user.email, name: user.name }, ...message });
  }

  return { message: 'Se houver uma conta com este e-mail, enviamos um link para criar uma senha nova.' };
};

const resetPassword = async ({ token, password }) => {
  const passwordHash = await bcrypt.hash(password, bcryptRounds);

  const user = await sequelize.transaction(async (transaction) => {
    const record = await consumeToken(PasswordReset, token, transaction);
    if (!record) throw new AppError('Este link é inválido ou expirou. Peça um novo.', 400, 'INVALID_LINK');

    const found = await User.findByPk(record.userId, { transaction, lock: transaction.LOCK.UPDATE });
    if (found.status === 'inactive') throw AppError.forbidden('Esta conta está desativada.', 'ACCOUNT_INACTIVE');

    // Quem recebeu o link no e-mail também provou que o e-mail é dele
    await found.update(
      { passwordHash, status: 'active', emailVerifiedAt: found.emailVerifiedAt || new Date(), lastLoginAt: new Date() },
      { transaction },
    );
    return found;
  });

  return buildSession(user);
};

/** Manda o link de confirmação para o e-mail novo (usado pela troca de e-mail no perfil). */
const sendEmailChange = async (user, newEmail) => {
  const token = await issueToken(EmailVerification, user.id, VERIFY_TTL, { newEmail });
  const message = templates.changeEmail({ name: user.name, newEmail, url: `${appUrl}/confirmar-email?token=${token}` });
  await email.send({ to: { email: newEmail, name: user.name }, ...message });
};

module.exports = { sendEmailChange, register, login, verifyEmail, resendVerification, forgotPassword, resetPassword };
