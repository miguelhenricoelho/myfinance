const { z, emptyToUndefined, page, limit } = require('../../validators/common');
const { createCategorySchema, updateCategorySchema } = require('../categories/categories.validator');

const listUsersSchema = z.object({
  q: emptyToUndefined(z.string().trim().max(80)),
  status: z.enum(['active', 'pending', 'inactive', 'all']).default('all'),
  page,
  limit,
});

const userStatusSchema = z.object({
  status: z.enum(['active', 'inactive'], { error: 'Escolha ativar ou desativar.' }),
});

module.exports = { listUsersSchema, userStatusSchema, createCategorySchema, updateCategorySchema };
