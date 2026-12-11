const { Router } = require('express');
const { sequelize } = require('./database');

const router = Router();

// Confirma que a API está no ar e que a conexão com o PostgreSQL funciona
router.get('/health', async (req, res) => {
  let database = 'ok';
  try {
    await sequelize.authenticate();
  } catch {
    database = 'unavailable';
  }

  res.status(database === 'ok' ? 200 : 503).json({
    status: database === 'ok' ? 'ok' : 'degraded',
    database,
    uptime: Math.round(process.uptime()),
  });
});

// Os módulos entram aqui a partir da Parte 2 (ex.: router.use('/accounts', accountRoutes))

module.exports = router;
