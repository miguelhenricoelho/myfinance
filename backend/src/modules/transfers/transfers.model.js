const { Model, DataTypes } = require('sequelize');

class Transfer extends Model {
  static associate(models) {
    Transfer.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    Transfer.belongsTo(models.Account, { foreignKey: 'sourceAccountId', as: 'source' });
    Transfer.belongsTo(models.Account, { foreignKey: 'destinationAccountId', as: 'destination' });
    Transfer.hasMany(models.FinancialMovement, { foreignKey: 'transferId', as: 'movements' });
  }
}

module.exports = (sequelize) => {
  Transfer.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      userId: { type: DataTypes.UUID, allowNull: false },
      sourceAccountId: { type: DataTypes.UUID, allowNull: false },
      destinationAccountId: { type: DataTypes.UUID, allowNull: false },
      amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
      transferDate: { type: DataTypes.DATEONLY, allowNull: false },
      description: { type: DataTypes.STRING(160), allowNull: true },
      status: { type: DataTypes.ENUM('completed', 'canceled'), allowNull: false, defaultValue: 'completed' },
    },
    { sequelize, modelName: 'Transfer', tableName: 'transfers', underscored: true },
  );
  return Transfer;
};
