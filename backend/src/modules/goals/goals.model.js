const { Model, DataTypes } = require('sequelize');

class FinancialGoal extends Model {
  static associate(models) {
    FinancialGoal.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    FinancialGoal.hasMany(models.GoalContribution, { foreignKey: 'goalId', as: 'contributions' });
  }
}

class GoalContribution extends Model {
  static associate(models) {
    GoalContribution.belongsTo(models.FinancialGoal, { foreignKey: 'goalId', as: 'goal' });
  }
}

module.exports = (sequelize) => {
  FinancialGoal.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      userId: { type: DataTypes.UUID, allowNull: false },
      name: { type: DataTypes.STRING(80), allowNull: false },
      description: { type: DataTypes.STRING(240), allowNull: true },
      targetAmount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      startDate: { type: DataTypes.DATEONLY, allowNull: false, defaultValue: DataTypes.NOW },
      deadline: { type: DataTypes.DATEONLY, allowNull: true },
      color: { type: DataTypes.STRING(7), allowNull: false, defaultValue: '#1F5A45' },
      status: { type: DataTypes.ENUM('active', 'completed', 'archived'), allowNull: false, defaultValue: 'active' },
    },
    { sequelize, modelName: 'FinancialGoal', tableName: 'financial_goals', underscored: true },
  );

  GoalContribution.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      goalId: { type: DataTypes.UUID, allowNull: false },
      type: { type: DataTypes.ENUM('deposit', 'withdrawal'), allowNull: false },
      amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      movementDate: { type: DataTypes.DATEONLY, allowNull: false },
      description: { type: DataTypes.STRING(160), allowNull: true },
    },
    { sequelize, modelName: 'GoalContribution', tableName: 'goal_contributions', underscored: true, updatedAt: false },
  );

  return { FinancialGoal, GoalContribution };
};
