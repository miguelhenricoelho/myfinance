const { Sequelize } = require('sequelize');
const { nodeEnv } = require('../config/env');
const dbConfig = require('../config/database')[nodeEnv];

const sequelize = dbConfig.use_env_variable
  ? new Sequelize(process.env[dbConfig.use_env_variable], dbConfig)
  : new Sequelize(dbConfig.database, dbConfig.username, dbConfig.password, dbConfig);

const models = {
  User: require('../modules/users/users.model')(sequelize),
  Account: require('../modules/accounts/accounts.model')(sequelize),
  Category: require('../modules/categories/categories.model')(sequelize),
  Transaction: require('../modules/transactions/transactions.model')(sequelize),
  FinancialMovement: require('../modules/movements/movements.model')(sequelize),
  Transfer: require('../modules/transfers/transfers.model')(sequelize),
  ...require('../modules/goals/goals.model')(sequelize),
  ...require('../modules/budgets/budgets.model')(sequelize),
  ...require('../modules/credit-cards/credit-cards.model')(sequelize),
  RecurringExpense: require('../modules/recurrences/recurrences.model')(sequelize),
  ...require('../modules/auth/tokens.model')(sequelize),
};

Object.values(models).forEach((model) => model.associate?.(models));

module.exports = { sequelize, Sequelize, ...models };
