const { z, positiveMoney, isoDate, emptyToUndefined } = require('../../validators/common');
const { today } = require('../../utils/dates');

const name = z
  .string({ error: 'Dê um nome para a meta.' })
  .trim()
  .min(2, { error: 'Dê um nome para a meta.' })
  .max(80, { error: 'Nome muito longo.' });

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: 'Cor inválida.' });

const createGoalSchema = z.object({
  name,
  description: emptyToUndefined(z.string().trim().max(240)),
  targetAmount: positiveMoney('Valor desejado'), // RN063
  startDate: isoDate('Data inicial').default(today),
  deadline: emptyToUndefined(isoDate('Prazo')),
  color: color.default('#1F5A45'),
});

const updateGoalSchema = z
  .object({
    name: name.optional(),
    description: z.preprocess((v) => (v === '' ? null : v), z.string().trim().max(240).nullable().optional()),
    targetAmount: positiveMoney('Valor desejado').optional(),
    deadline: z.preprocess((v) => (v === '' ? null : v), isoDate('Prazo').nullable().optional()),
    color: color.optional(),
    // Reativar uma meta arquivada
    status: z.enum(['active']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { error: 'Nada para atualizar.' });

// RN066: aportes e retiradas
const contributionSchema = z.object({
  type: z.enum(['deposit', 'withdrawal'], { error: 'Escolha aporte ou retirada.' }),
  amount: positiveMoney('Valor'),
  movementDate: isoDate('Data').default(today),
  description: emptyToUndefined(z.string().trim().max(160)),
});

const listGoalsSchema = z.object({
  status: z.enum(['active', 'completed', 'archived', 'all']).default('all'),
});

module.exports = { createGoalSchema, updateGoalSchema, contributionSchema, listGoalsSchema };
