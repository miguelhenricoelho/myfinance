const { Model, DataTypes } = require('sequelize');

class RecurringExpense extends Model {
  static associate(models) {
    RecurringExpense.belongsTo(models.Account, { foreignKey: 'accountId', as: 'account' });
    RecurringExpense.belongsTo(models.Category, { foreignKey: 'categoryId', as: 'category' });
    RecurringExpense.hasMany(models.Transaction, { foreignKey: 'recurrenceId', as: 'occurrences' });
  }
}

module.exports = (sequelize) => {
  RecurringExpense.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      userId: { type: DataTypes.UUID, allowNull: false },
      accountId: { type: DataTypes.UUID, allowNull: false },
      categoryId: { type: DataTypes.UUID, allowNull: false },
      description: { type: DataTypes.STRING(160), allowNull: false },
      amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      frequency: {
        type: DataTypes.ENUM('weekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'),
        allowNull: false,
      },
      startDate: { type: DataTypes.DATEONLY, allowNull: false },
      endDate: { type: DataTypes.DATEONLY, allowNull: true },
      dueDay: { type: DataTypes.SMALLINT, allowNull: true },
      nextOccurrence: { type: DataTypes.DATEONLY, allowNull: true },
      status: { type: DataTypes.ENUM('active', 'paused', 'ended'), allowNull: false, defaultValue: 'active' },
    },
    { sequelize, modelName: 'RecurringExpense', tableName: 'recurring_expenses', underscored: true },
  );
  return RecurringExpense;
};
