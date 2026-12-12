const { Model, DataTypes } = require('sequelize');

class Budget extends Model {
  static associate(models) {
    Budget.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    Budget.hasMany(models.BudgetCategory, { foreignKey: 'budgetId', as: 'items' });
  }
}

class BudgetCategory extends Model {
  static associate(models) {
    BudgetCategory.belongsTo(models.Budget, { foreignKey: 'budgetId', as: 'budget' });
    BudgetCategory.belongsTo(models.Category, { foreignKey: 'categoryId', as: 'category' });
  }
}

module.exports = (sequelize) => {
  Budget.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      userId: { type: DataTypes.UUID, allowNull: false },
      month: { type: DataTypes.SMALLINT, allowNull: false },
      year: { type: DataTypes.SMALLINT, allowNull: false },
      status: { type: DataTypes.ENUM('active', 'archived'), allowNull: false, defaultValue: 'active' },
    },
    { sequelize, modelName: 'Budget', tableName: 'budgets', underscored: true },
  );

  BudgetCategory.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      budgetId: { type: DataTypes.UUID, allowNull: false },
      categoryId: { type: DataTypes.UUID, allowNull: false },
      limitAmount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    },
    { sequelize, modelName: 'BudgetCategory', tableName: 'budget_categories', underscored: true },
  );

  return { Budget, BudgetCategory };
};
