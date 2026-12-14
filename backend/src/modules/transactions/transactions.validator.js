const { z, uuid, positiveMoney, isoDate, emptyToUndefined, page, limit } = require('../../validators/common');

const type = z.enum(['income', 'expense'], { error: 'Escolha receita ou despesa.' });

// RN023 e RN031: descrição obrigatória
const description = z
  .string({ error: 'Informe a descrição.' })
  .trim()
  .min(1, { error: 'Informe a descrição.' })
  .max(160, { error: 'Descrição muito longa.' });

const notes = emptyToUndefined(z.string().trim().max(1000, { error: 'Observação muito longa.' }));

const createTransactionSchema = z
  .object({
    type,
    description,
    amount: positiveMoney('Valor'), // RN024 e RN032
    accountId: uuid('Conta'), // RN026
    categoryId: uuid('Categoria'), // RN025 e RN033
    competenceDate: isoDate('Data de competência'),
    dueDate: emptyToUndefined(isoDate('Data de vencimento')),
    notes,
    // Permite lançar algo que já foi pago ou recebido
    settled: z.boolean().default(false),
    paymentDate: emptyToUndefined(isoDate('Data de pagamento')),
  })
  .refine((data) => !data.settled || data.paymentDate, {
    // RN036
    error: 'Informe a data de pagamento.',
    path: ['paymentDate'],
  });

const updateTransactionSchema = z
  .object({
    description: description.optional(),
    amount: positiveMoney('Valor').optional(),
    accountId: uuid('Conta').optional(),
    categoryId: uuid('Categoria').optional(),
    competenceDate: isoDate('Data de competência').optional(),
    dueDate: z.preprocess((v) => (v === '' ? null : v), isoDate('Data de vencimento').nullable().optional()),
    notes: z.preprocess((v) => (v === '' ? null : v), z.string().trim().max(1000).nullable().optional()),
  })
  .refine((data) => Object.keys(data).length > 0, { error: 'Nada para atualizar.' });

const settleSchema = z.object({
  paymentDate: emptyToUndefined(isoDate('Data de pagamento')),
  // RN035: conta de onde o dinheiro saiu (ou entrou); se omitida, usa a do lançamento
  accountId: emptyToUndefined(uuid('Conta')),
});

const listTransactionsSchema = z
  .object({
    type: type.optional(),
    status: z.enum(['pending', 'paid', 'received', 'canceled', 'overdue', 'settled']).optional(),
    accountId: emptyToUndefined(uuid('Conta')),
    categoryId: emptyToUndefined(uuid('Categoria')),
    creditCardId: emptyToUndefined(uuid('Cartão')),
    from: emptyToUndefined(isoDate('Data inicial')),
    to: emptyToUndefined(isoDate('Data final')),
    q: emptyToUndefined(z.string().trim().max(80)),
    sort: z.enum(['competence_date', 'due_date', 'amount', 'created_at']).default('competence_date'),
    order: z.enum(['asc', 'desc']).default('desc'),
    page,
    limit,
  })
  .refine((data) => !data.from || !data.to || data.from <= data.to, {
    error: 'A data inicial precisa ser antes da final.',
    path: ['from'],
  });

module.exports = { createTransactionSchema, updateTransactionSchema, settleSchema, listTransactionsSchema };
