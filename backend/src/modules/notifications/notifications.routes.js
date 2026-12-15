const { Router } = require('express');
const { generateDue } = require('../recurrences/recurrences.service');
const service = require('./notifications.service');

const router = Router();

router.get('/', async (req, res) => {
  await generateDue(req.user.id);
  res.json({ items: await service.list(req.user.id) });
});

module.exports = router;
