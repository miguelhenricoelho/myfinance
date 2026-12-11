const bcrypt = require('bcrypt');
const { User } = require('../../database');
const AppError = require('../../utils/AppError');
const { bcryptRounds } = require('../../config/env');

const getProfile = async (userId) => (await User.findByPk(userId)).toPublicJSON();

// O e-mail não muda por aqui: é o login da pessoa
const updateProfile = async (userId, data) => {
  const user = await User.findByPk(userId);
  await user.update(data);
  return user.toPublicJSON();
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.scope('withPassword').findByPk(userId);
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) {
    throw new AppError('Senha atual incorreta.', 422, 'VALIDATION_ERROR', [
      { field: 'currentPassword', message: 'Senha atual incorreta.' },
    ]);
  }

  // RN003
  await user.update({ passwordHash: await bcrypt.hash(newPassword, bcryptRounds) });
  return { message: 'Senha alterada.' };
};

module.exports = { getProfile, updateProfile, changePassword };
