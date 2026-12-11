const { z, uuid, isoDate, emptyToUndefined } = require('../../validators/common');
const { today } = require('../../utils/dates');

const firstOfMonth = () => `${today().slice(0, 8)}01`;

// RN076: os filtros de período, conta e categoria funcionam juntos
const filtersSchema = z
  .object({
    from: isoDate('Data inicial').default(firstOfMonth),
    to: isoDate('Data final').default(today),
    accountId: emptyToUndefined(uuid('Conta')),
    categoryId: emptyToUndefined(uuid('Categoria')),
  })
  .refine((f) => f.from <= f.to, { error: 'A data inicial precisa ser antes da final.', path: ['from'] })
  .refine((f) => (new Date(f.to) - new Date(f.from)) / 86400000 <= 366 * 5, {
    error: 'O período pode ter no máximo 5 anos.',
    path: ['to'],
  });

const exportSchema = filtersSchema.and(
  z.object({
    report: z.enum(['income', 'expenses', 'cash-flow'], { error: 'Relatório inválido.' }),
  }),
);

module.exports = { filtersSchema, exportSchema };
