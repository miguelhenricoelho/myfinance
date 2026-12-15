const { Model, DataTypes } = require('sequelize');

/**
 * Links enviados por e-mail (confirmar cadastro e redefinir senha).
 * O banco guarda só o SHA-256 do token: quem lê o banco não consegue usar o link.
 */
const attributes = () => ({
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  userId: { type: DataTypes.UUID, allowNull: false },
  tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  usedAt: { type: DataTypes.DATE, allowNull: true },
});

class EmailVerification extends Model {}
// Na troca de e-mail, o endereço novo fica no próprio token até ser confirmado
class PasswordReset extends Model {}

module.exports = (sequelize) => {
  const options = (modelName, tableName) => ({
    sequelize,
    modelName,
    tableName,
    underscored: true,
    updatedAt: false,
  });

  EmailVerification.init(
    { ...attributes(), newEmail: { type: DataTypes.STRING(160), allowNull: true } },
    options('EmailVerification', 'email_verifications'),
  );
  PasswordReset.init(attributes(), options('PasswordReset', 'password_resets'));

  return { EmailVerification, PasswordReset };
};
