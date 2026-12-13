const { Model, DataTypes } = require('sequelize');

class Category extends Model {
  static associate(models) {
    Category.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    Category.hasMany(models.Transaction, { foreignKey: 'categoryId', as: 'transactions' });
  }
}

module.exports = (sequelize) => {
  Category.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      userId: { type: DataTypes.UUID, allowNull: true },
      name: { type: DataTypes.STRING(60), allowNull: false },
      type: { type: DataTypes.ENUM('income', 'expense'), allowNull: false },
      color: { type: DataTypes.STRING(7), allowNull: false, defaultValue: '#5E5A52' },
      icon: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'tag' },
      isDefault: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
    },
    { sequelize, modelName: 'Category', tableName: 'categories', underscored: true },
  );
  return Category;
};
