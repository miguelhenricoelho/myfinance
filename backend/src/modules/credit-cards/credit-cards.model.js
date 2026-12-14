const { Model, DataTypes } = require('sequelize');

class CreditCard extends Model {
  static associate(models) {
    CreditCard.belongsTo(models.Account, { foreignKey: 'accountId', as: 'account' });
    CreditCard.hasMany(models.Invoice, { foreignKey: 'creditCardId', as: 'invoices' });
    CreditCard.hasMany(models.Purchase, { foreignKey: 'creditCardId', as: 'purchases' });
  }
}

class Invoice extends Model {
  static associate(models) {
    Invoice.belongsTo(models.CreditCard, { foreignKey: 'creditCardId', as: 'creditCard' });
    Invoice.hasMany(models.Installment, { foreignKey: 'invoiceId', as: 'installments' });
    Invoice.belongsTo(models.Account, { foreignKey: 'paidAccountId', as: 'paidAccount' });
  }
}

class Purchase extends Model {
  static associate(models) {
    Purchase.belongsTo(models.CreditCard, { foreignKey: 'creditCardId', as: 'creditCard' });
    Purchase.belongsTo(models.Category, { foreignKey: 'categoryId', as: 'category' });
    Purchase.hasMany(models.Installment, { foreignKey: 'purchaseId', as: 'installments' });
  }
}

class Installment extends Model {
  static associate(models) {
    Installment.belongsTo(models.Purchase, { foreignKey: 'purchaseId', as: 'purchase' });
    Installment.belongsTo(models.Invoice, { foreignKey: 'invoiceId', as: 'invoice' });
    Installment.belongsTo(models.Transaction, { foreignKey: 'transactionId', as: 'transaction' });
  }
}

// Funções (e não objetos): o Sequelize altera a definição de cada atributo, então cada modelo precisa da sua
const uuid = () => ({ type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 });
const money = () => ({ type: DataTypes.DECIMAL(14, 2), allowNull: false });

module.exports = (sequelize) => {
  const options = (modelName, tableName) => ({ sequelize, modelName, tableName, underscored: true });

  CreditCard.init(
    {
      id: uuid(),
      userId: { type: DataTypes.UUID, allowNull: false },
      accountId: { type: DataTypes.UUID, allowNull: false },
      name: { type: DataTypes.STRING(80), allowNull: false },
      institution: { type: DataTypes.STRING(80), allowNull: true },
      creditLimit: money(),
      closingDay: { type: DataTypes.SMALLINT, allowNull: false },
      dueDay: { type: DataTypes.SMALLINT, allowNull: false },
      color: { type: DataTypes.STRING(7), allowNull: true },
      status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
    },
    options('CreditCard', 'credit_cards'),
  );

  Invoice.init(
    {
      id: uuid(),
      userId: { type: DataTypes.UUID, allowNull: false },
      creditCardId: { type: DataTypes.UUID, allowNull: false },
      referenceMonth: { type: DataTypes.SMALLINT, allowNull: false },
      referenceYear: { type: DataTypes.SMALLINT, allowNull: false },
      closingDate: { type: DataTypes.DATEONLY, allowNull: false },
      dueDate: { type: DataTypes.DATEONLY, allowNull: false },
      paidAmount: { type: DataTypes.DECIMAL(14, 2), allowNull: true },
      status: { type: DataTypes.ENUM('open', 'paid'), allowNull: false, defaultValue: 'open' },
      paidAt: { type: DataTypes.DATEONLY, allowNull: true },
      paidAccountId: { type: DataTypes.UUID, allowNull: true },
    },
    options('Invoice', 'invoices'),
  );

  Purchase.init(
    {
      id: uuid(),
      userId: { type: DataTypes.UUID, allowNull: false },
      creditCardId: { type: DataTypes.UUID, allowNull: false },
      categoryId: { type: DataTypes.UUID, allowNull: false },
      description: { type: DataTypes.STRING(160), allowNull: false },
      totalAmount: money(),
      purchaseDate: { type: DataTypes.DATEONLY, allowNull: false },
      installmentsCount: { type: DataTypes.SMALLINT, allowNull: false },
      status: { type: DataTypes.ENUM('active', 'canceled'), allowNull: false, defaultValue: 'active' },
    },
    options('Purchase', 'purchases'),
  );

  Installment.init(
    {
      id: uuid(),
      purchaseId: { type: DataTypes.UUID, allowNull: false },
      invoiceId: { type: DataTypes.UUID, allowNull: false },
      transactionId: { type: DataTypes.UUID, allowNull: true },
      installmentNumber: { type: DataTypes.SMALLINT, allowNull: false },
      amount: money(),
      dueDate: { type: DataTypes.DATEONLY, allowNull: false },
      status: { type: DataTypes.ENUM('pending', 'paid', 'canceled'), allowNull: false, defaultValue: 'pending' },
    },
    options('Installment', 'installments'),
  );

  return { CreditCard, Invoice, Purchase, Installment };
};
