const { Model, DataTypes } = require('sequelize');

class User extends Model {
  static associate(models) {
    User.hasMany(models.Account, { foreignKey: 'userId', as: 'accounts' });
    User.hasMany(models.Category, { foreignKey: 'userId', as: 'categories' });
    User.hasMany(models.Transaction, { foreignKey: 'userId', as: 'transactions' });
    User.hasMany(models.FinancialMovement, { foreignKey: 'userId', as: 'movements' });
  }

  isActive() {
    return this.status === 'active';
  }

  isPending() {
    return this.status === 'pending';
  }

  // Dados que podem sair pela API: nunca inclui o hash da senha
  toPublicJSON() {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      phone: this.phone,
      birthDate: this.birthDate,
      role: this.role,
      status: this.status,
      emailVerified: Boolean(this.emailVerifiedAt),
      notifyDueDates: this.notifyDueDates,
      createdAt: this.createdAt,
    };
  }
}

module.exports = (sequelize) => {
  User.init(
    {
      id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
      name: { type: DataTypes.STRING(120), allowNull: false },
      email: {
        type: DataTypes.STRING(160),
        allowNull: false,
        unique: true,
        set(value) {
          this.setDataValue('email', String(value).trim().toLowerCase());
        },
      },
      passwordHash: { type: DataTypes.STRING(255), allowNull: false },
      phone: { type: DataTypes.STRING(20), allowNull: true },
      birthDate: { type: DataTypes.DATEONLY, allowNull: true },
      role: { type: DataTypes.ENUM('user', 'admin'), allowNull: false, defaultValue: 'user' },
      status: { type: DataTypes.ENUM('pending', 'active', 'inactive'), allowNull: false, defaultValue: 'active' },
      lastLoginAt: { type: DataTypes.DATE, allowNull: true },
      emailVerifiedAt: { type: DataTypes.DATE, allowNull: true },
      notifyDueDates: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      lastReminderOn: { type: DataTypes.DATEONLY, allowNull: true },
    },
    {
      sequelize,
      modelName: 'User',
      tableName: 'users',
      underscored: true,
      defaultScope: { attributes: { exclude: ['passwordHash'] } },
      scopes: { withPassword: { attributes: { include: ['passwordHash'] } } },
    },
  );
  return User;
};
