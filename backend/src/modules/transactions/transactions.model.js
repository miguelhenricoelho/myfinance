const { Model, DataTypes } = require('sequelize');

class Transaction extends Model {
  static associate(models) {
    Transaction.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    Transaction.belongsTo(models.Account, { foreignKey: 'accountId', as: 'account' });
    Transaction.belongsTo(models.Category, { foreignKey: 'categoryId', as: 'category' });
    Transaction.hasMany(models.FinancialMovement, { foreignKey: 'transactionId', as: 'movements' });
    Transaction.belongsTo(models.CreditCard, { foreignKey: 'creditCardId', as: 'creditCard' });
    Transaction.belongsTo(models.RecurringExpense, { foreignKey: 'recurrenceId', as: 'recurrence' });
  }
}

module.exports = (sequelize) => {
  Transaction.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      userId: { type: DataTypes.UUID, allowNull: false },
      accountId: { type: DataTypes.UUID, allowNull: false },
      categoryId: { type: DataTypes.UUID, allowNull: false },
      type: { type: DataTypes.ENUM('income', 'expense'), allowNull: false },
      description: { type: DataTypes.STRING(160), allowNull: false },
      amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      competenceDate: { type: DataTypes.DATEONLY, allowNull: false },
      dueDate: { type: DataTypes.DATEONLY, allowNull: true },
      paymentDate: { type: DataTypes.DATEONLY, allowNull: true },
      status: {
        type: DataTypes.ENUM('pending', 'paid', 'received', 'canceled'),
        allowNull: false,
        defaultValue: 'pending',
      },
      notes: { type: DataTypes.TEXT, allowNull: true },
      // Parcela de compra no cartão: só muda pela fatura (RN051)
      creditCardId: { type: DataTypes.UUID, allowNull: true },
      // Ocorrência gerada por uma despesa recorrente (RN040)
      recurrenceId: { type: DataTypes.UUID, allowNull: true },
    },
    { sequelize, modelName: 'Transaction', tableName: 'transactions', underscored: true },
  );
  return Transaction;
};
