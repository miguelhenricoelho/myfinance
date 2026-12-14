const { z, uuid, positiveMoney, isoDate, emptyToUndefined } = require('../../validators/common');

const FREQUENCIES = ['weekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'];

const dueDay = z.coerce.number().int().min(1, { error: 'Dia inválido.' }).max(31, { error: 'Dia inválido.' });
const description = z.string({ error: 'Informe a descrição.' }).trim().min(2, { error: 'Descreva a despesa.' }).max(160);

const createRecurrenceSchema = z
  .object({
    description,
    amount: positiveMoney('Valor'),
    accountId: uuid('Conta'),
    categoryId: uuid('Categoria'),
    frequency: z.enum(FREQUENCIES, { error: 'Escolha a frequência.' }),
    startDate: isoDate('Data inicial'),
    // RN042: data final opcional
    endDate: emptyToUndefined(isoDate('Data final')),
    dueDay: emptyToUndefined(dueDay),
  })
  .refine((data) => !data.endDate || data.endDate >= data.startDate, {
    error: 'A data final precisa ser depois do início.',
    path: ['endDate'],
  });

const updateRecurrenceSchema = z
  .object({
    description: description.optional(),
    amount: positiveMoney('Valor').optional(),
    accountId: uuid('Conta').optional(),
    categoryId: uuid('Categoria').optional(),
    endDate: z.preprocess((v) => (v === '' ? null : v), isoDate('Data final').nullable().optional()),
    dueDay: dueDay.optional(),
    // RN044: também atualizar as ocorrências já lançadas e ainda não pagas
    applyToPending: z.boolean().default(false),
  })
  .refine((data) => Object.keys(data).some((key) => key !== 'applyToPending'), { error: 'Nada para atualizar.' });

const listRecurrencesSchema = z.object({ status: z.enum(['active', 'paused', 'ended', 'all']).default('all') });

module.exports = { createRecurrenceSchema, updateRecurrenceSchema, listRecurrencesSchema, FREQUENCIES };
