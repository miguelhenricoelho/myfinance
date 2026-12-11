const { Model, DataTypes } = require('sequelize');

class Account extends Model {
  static associate(models) {
    Account.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    Account.hasMany(models.Transaction, { foreignKey: 'accountId', as: 'transactions' });
    Account.hasMany(models.FinancialMovement, { foreignKey: 'accountId', as: 'movements' });
  }
}

module.exports = (sequelize) => {
  Account.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      userId: { type: DataTypes.UUID, allowNull: false },
      name: { type: DataTypes.STRING(80), allowNull: false },
      type: {
        type: DataTypes.ENUM('checking', 'savings', 'wallet', 'digital', 'cash', 'other'),
        allowNull: false,
      },
      institution: { type: DataTypes.STRING(80), allowNull: true },
      initialBalance: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
    },
    { sequelize, modelName: 'Account', tableName: 'accounts', underscored: true },
  );
  return Account;
};
