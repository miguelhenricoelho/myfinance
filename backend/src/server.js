const app = require('./app');
const { port } = require('./config/env');
const { sequelize } = require('./database');
const reminders = require('./modules/reminders/reminders.service');

const start = async () => {
  try {
    await sequelize.authenticate();
    app.listen(port, () => {
      console.log(`MyFinance API rodando em http://localhost:${port}/api`);
    });
    // Lembretes de contas a vencer por e-mail
    reminders.start();
  } catch (err) {
    console.error('Não foi possível conectar ao banco de dados:', err.message);
    process.exit(1);
  }
};

start();
