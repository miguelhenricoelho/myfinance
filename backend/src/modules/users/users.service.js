const bcrypt = require('bcrypt');
const { QueryTypes } = require('sequelize');
const { sequelize, User } = require('../../database');
const email = require('../email/email.service');
const { sendEmailChange } = require('../auth/auth.service');
const AppError = require('../../utils/AppError');
const { bcryptRounds } = require('../../config/env');

const getProfile = async (userId) => (await User.findByPk(userId)).toPublicJSON();

// O e-mail tem rota própria (changeEmail): é o login da pessoa
const updateProfile = async (userId, data) => {
  const user = await User.findByPk(userId);
  await user.update(data);
  return user.toPublicJSON();
};

/** Carrega o usuário e confere a senha: as ações sensíveis do perfil pedem a senha de novo. */
const checkPassword = async (userId, password, field = 'currentPassword') => {
  const user = await User.scope('withPassword').findByPk(userId);
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    throw new AppError('Senha incorreta.', 422, 'VALIDATION_ERROR', [{ field, message: 'Senha incorreta.' }]);
  }
  return user;
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await checkPassword(userId, currentPassword);

  // RN003
  await user.update({ passwordHash: await bcrypt.hash(newPassword, bcryptRounds) });
  return { message: 'Senha alterada.' };
};

/**
 * Troca de e-mail. Com o envio de e-mails ligado, o novo endereço só vale depois do link de confirmação
 * (até lá, o login continua com o e-mail antigo). Sem envio configurado, troca na hora.
 */
const changeEmail = async (userId, { email: newEmail, password }) => {
  const user = await checkPassword(userId, password, 'password');
  if (newEmail === user.email) {
    throw new AppError('Este já é o seu e-mail.', 422, 'VALIDATION_ERROR', [{ field: 'email', message: 'Este já é o seu e-mail.' }]);
  }

  // RN001
  const taken = await User.findOne({ where: { email: newEmail } });
  if (taken) {
    throw new AppError('Este e-mail já está em uso.', 409, 'EMAIL_IN_USE', [{ field: 'email', message: 'Este e-mail já está em uso.' }]);
  }

  if (email.verificationRequired()) {
    await sendEmailChange(user, newEmail);
    return { pending: true, email: newEmail, user: user.toPublicJSON() };
  }

  await user.update({ email: newEmail, emailVerifiedAt: new Date() });
  return { pending: false, email: newEmail, user: user.toPublicJSON() };
};

/* ---------- LGPD: portabilidade e exclusão ---------- */

// Tudo que pertence ao usuário, tabela por tabela. As tabelas sem user_id são alcançadas pela tabela "dona".
const OWNED = {
  accounts: 'SELECT * FROM accounts WHERE user_id = :userId ORDER BY created_at',
  categories: 'SELECT * FROM categories WHERE user_id = :userId ORDER BY created_at',
  transactions: 'SELECT * FROM transactions WHERE user_id = :userId ORDER BY competence_date, created_at',
  financialMovements: 'SELECT * FROM financial_movements WHERE user_id = :userId ORDER BY movement_date, created_at',
  transfers: 'SELECT * FROM transfers WHERE user_id = :userId ORDER BY transfer_date, created_at',
  creditCards: 'SELECT * FROM credit_cards WHERE user_id = :userId ORDER BY created_at',
  invoices: 'SELECT * FROM invoices WHERE user_id = :userId ORDER BY reference_year, reference_month',
  purchases: 'SELECT * FROM purchases WHERE user_id = :userId ORDER BY purchase_date, created_at',
  installments: `SELECT i.* FROM installments i JOIN purchases p ON p.id = i.purchase_id
                 WHERE p.user_id = :userId ORDER BY p.purchase_date, i.installment_number`,
  recurringExpenses: 'SELECT * FROM recurring_expenses WHERE user_id = :userId ORDER BY created_at',
  financialGoals: 'SELECT * FROM financial_goals WHERE user_id = :userId ORDER BY created_at',
  goalContributions: `SELECT c.* FROM goal_contributions c JOIN financial_goals g ON g.id = c.goal_id
                      WHERE g.user_id = :userId ORDER BY c.movement_date, c.created_at`,
  budgets: 'SELECT * FROM budgets WHERE user_id = :userId ORDER BY year, month',
  budgetCategories: `SELECT bc.* FROM budget_categories bc JOIN budgets b ON b.id = bc.budget_id
                     WHERE b.user_id = :userId`,
};

/** Portabilidade (LGPD): todos os dados do usuário num único arquivo JSON. */
const exportData = async (userId) => {
  const user = await User.findByPk(userId);
  const entries = await Promise.all(
    Object.entries(OWNED).map(async ([key, sql]) => [
      key,
      await sequelize.query(sql, { replacements: { userId }, type: QueryTypes.SELECT }),
    ]),
  );

  return {
    app: 'MyFinance',
    exportedAt: new Date().toISOString(),
    user: user.toPublicJSON(),
    ...Object.fromEntries(entries),
  };
};

// Ordem de exclusão: primeiro quem aponta para os outros, por causa das chaves estrangeiras
const DELETE_ORDER = [
  'DELETE FROM financial_movements WHERE user_id = :userId',
  'DELETE FROM installments WHERE purchase_id IN (SELECT id FROM purchases WHERE user_id = :userId)',
  'DELETE FROM transactions WHERE user_id = :userId',
  'DELETE FROM purchases WHERE user_id = :userId',
  'DELETE FROM invoices WHERE user_id = :userId',
  'DELETE FROM recurring_expenses WHERE user_id = :userId',
  'DELETE FROM credit_cards WHERE user_id = :userId',
  'DELETE FROM transfers WHERE user_id = :userId',
  'DELETE FROM goal_contributions WHERE goal_id IN (SELECT id FROM financial_goals WHERE user_id = :userId)',
  'DELETE FROM financial_goals WHERE user_id = :userId',
  'DELETE FROM budget_categories WHERE budget_id IN (SELECT id FROM budgets WHERE user_id = :userId)',
  'DELETE FROM budgets WHERE user_id = :userId',
  'DELETE FROM categories WHERE user_id = :userId',
  'DELETE FROM accounts WHERE user_id = :userId',
  'DELETE FROM email_verifications WHERE user_id = :userId',
  'DELETE FROM password_resets WHERE user_id = :userId',
  'DELETE FROM users WHERE id = :userId',
];

/**
 * Exclusão da conta (LGPD, seção 7.5): pede a senha e apaga tudo numa única transação.
 * Se qualquer passo falhar, nada é apagado. O administrador não se exclui por aqui,
 * para a plataforma nunca ficar sem administrador.
 */
const deleteAccount = async (userId, { password }) => {
  const user = await checkPassword(userId, password, 'password');
  if (user.role === 'admin') {
    throw AppError.forbidden('A conta de administrador não pode ser excluída pelo perfil.', 'ADMIN_ACCOUNT');
  }

  await sequelize.transaction(async (transaction) => {
    for (const sql of DELETE_ORDER) {
      await sequelize.query(sql, { replacements: { userId }, transaction });
    }
  });

  return { message: 'Conta excluída.' };
};

module.exports = { getProfile, updateProfile, changePassword, changeEmail, exportData, deleteAccount };
