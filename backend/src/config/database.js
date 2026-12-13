const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env'), quiet: true });

const base = {
  dialect: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  logging: false,
  define: {
    underscored: true,
    timestamps: true,
  },
};

module.exports = {
  development: {
    ...base,
    database: process.env.DB_NAME || 'myfinance',
  },
  test: {
    ...base,
    database: process.env.DB_NAME_TEST || 'myfinance_test',
  },
  production: {
    ...base,
    use_env_variable: 'DATABASE_URL',
    dialectOptions: {
      ssl: { require: true, rejectUnauthorized: false },
    },
  },
};
