const { z, uuid, positiveMoney, isoDate, emptyToUndefined, page, limit } = require('../../validators/common');
const { today } = require('../../utils/dates');

const createTransferSchema = z
  .object({
    sourceAccountId: uuid('Conta de origem'),
    destinationAccountId: uuid('Conta de destino'),
    amount: positiveMoney('Valor'), // RN059
    transferDate: isoDate('Data').default(today),
    description: emptyToUndefined(z.string().trim().max(160, { error: 'Descrição muito longa.' })),
  })
  // RN058: origem diferente do destino
  .refine((data) => data.sourceAccountId !== data.destinationAccountId, {
    error: 'Escolha contas diferentes para origem e destino.',
    path: ['destinationAccountId'],
  });

const listTransfersSchema = z.object({
  accountId: emptyToUndefined(uuid('Conta')),
  from: emptyToUndefined(isoDate('Data inicial')),
  to: emptyToUndefined(isoDate('Data final')),
  status: z.enum(['completed', 'canceled', 'all']).default('all'),
  page,
  limit,
});

module.exports = { createTransferSchema, listTransfersSchema };
