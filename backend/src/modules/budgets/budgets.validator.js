const { z, uuid, positiveMoney } = require('../../validators/common');

const items = z
  .array(
    z.object({
      categoryId: uuid('Categoria'),
      limitAmount: positiveMoney('Limite'), // RN070
    }),
    { error: 'Informe os limites por categoria.' },
  )
  .min(1, { error: 'Defina o limite de pelo menos uma categoria.' })
  .max(50)
  .refine((list) => new Set(list.map((i) => i.categoryId)).size === list.length, {
    error: 'Cada categoria só pode aparecer uma vez.',
  });

// RN069: orçamento vinculado a mês e ano
const createBudgetSchema = z.object({
  month: z.coerce.number().int().min(1, { error: 'Mês inválido.' }).max(12, { error: 'Mês inválido.' }),
  year: z.coerce.number().int().min(2000).max(2100),
  items,
});

const updateBudgetSchema = z.object({ items });

const listBudgetsSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

module.exports = { createBudgetSchema, updateBudgetSchema, listBudgetsSchema };
