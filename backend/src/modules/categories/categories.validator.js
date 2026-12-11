const { z } = require('../../validators/common');

const name = z
  .string({ error: 'Informe o nome da categoria.' })
  .trim()
  .min(2, { error: 'O nome precisa ter pelo menos 2 letras.' })
  .max(60, { error: 'Nome muito longo.' });

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: 'Cor inválida. Use o formato #RRGGBB.' });
const icon = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{2,40}$/, { error: 'Ícone inválido.' });

// RN018: toda categoria é de receita ou de despesa
const type = z.enum(['income', 'expense'], { error: 'Escolha se a categoria é de receita ou de despesa.' });

const createCategorySchema = z.object({
  name,
  type,
  color: color.default('#5E5A52'),
  icon: icon.default('tag'),
});

// O tipo não muda depois de criada: lançamentos antigos dependem dele
const updateCategorySchema = z
  .object({
    name: name.optional(),
    color: color.optional(),
    icon: icon.optional(),
    status: z.enum(['active', 'inactive']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { error: 'Nada para atualizar.' });

const listCategoriesSchema = z.object({
  type: z.enum(['income', 'expense']).optional(),
  status: z.enum(['active', 'inactive', 'all']).default('active'),
});

module.exports = { createCategorySchema, updateCategorySchema, listCategoriesSchema };
