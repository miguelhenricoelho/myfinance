const { Model, DataTypes } = require('sequelize');

class FinancialMovement extends Model {
  static associate(models) {
    FinancialMovement.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    FinancialMovement.belongsTo(models.Account, { foreignKey: 'accountId', as: 'account' });
    FinancialMovement.belongsTo(models.Transaction, { foreignKey: 'transactionId', as: 'transaction' });
    FinancialMovement.belongsTo(models.Transfer, { foreignKey: 'transferId', as: 'transfer' });
    FinancialMovement.belongsTo(models.Invoice, { foreignKey: 'invoiceId', as: 'invoice' });
  }
}

module.exports = (sequelize) => {
  FinancialMovement.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      userId: { type: DataTypes.UUID, allowNull: false },
      accountId: { type: DataTypes.UUID, allowNull: false },
      transactionId: { type: DataTypes.UUID, allowNull: true },
      transferId: { type: DataTypes.UUID, allowNull: true },
      invoiceId: { type: DataTypes.UUID, allowNull: true },
      type: { type: DataTypes.ENUM('in', 'out'), allowNull: false },
      amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      movementDate: { type: DataTypes.DATEONLY, allowNull: false },
      description: { type: DataTypes.STRING(160), allowNull: true },
    },
    {
      sequelize,
      modelName: 'FinancialMovement',
      tableName: 'financial_movements',
      underscored: true,
      // Movimentações não são editadas: só criadas (e revertidas por outra movimentação)
      updatedAt: false,
    },
  );
  return FinancialMovement;
};
