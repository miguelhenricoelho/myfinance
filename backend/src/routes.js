const { Router } = require('express');
const authRoutes = require('./modules/auth/auth.routes');

const router = Router();

router.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: Math.round(process.uptime()) });
});

router.use('/auth', authRoutes);

module.exports = router;
