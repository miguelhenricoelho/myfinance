const { Router } = require('express');
const validate = require('../../middlewares/validate.middleware');
const { z } = require('../../validators/common');
const { search } = require('./search.service');

const router = Router();

const searchSchema = z.object({
  q: z.string({ error: 'Digite o que procurar.' }).trim().min(2, { error: 'Digite pelo menos 2 letras.' }).max(80),
});

router.get('/', validate(searchSchema, 'query'), async (req, res) => res.json(await search(req.user.id, req.validated.query)));

module.exports = router;
