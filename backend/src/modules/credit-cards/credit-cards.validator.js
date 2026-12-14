const { z, uuid, positiveMoney, isoDate, emptyToUndefined, page, limit } = require('../../validators/common');

// RN046: dia válido do mês (meses curtos usam o último dia)
const day = (label) =>
  z.coerce
    .number({ error: `Informe o dia de ${label}.` })
    .int({ error: `Dia de ${label} inválido.` })
    .min(1, { error: `Dia de ${label} inválido.` })
    .max(31, { error: `Dia de ${label} inválido.` });

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: 'Cor inválida.' });
const optionalText = (max) => z.preprocess((v) => (v === '' ? null : v), z.string().trim().max(max).nullable().optional());

const cardFields = {
  name: z.string({ error: 'Informe o nome do cartão.' }).trim().min(2, { error: 'O nome precisa ter pelo menos 2 letras.' }).max(80),
  institution: optionalText(80),
  // RN045: limite maior que zero
  creditLimit: positiveMoney('Limite'),
  closingDay: day('fechamento'),
  dueDay: day('vencimento'),
  accountId: uuid('Conta'),
  color: color.nullable().optional(),
};

const sameDay = (data) => data.closingDay === undefined || data.dueDay === undefined || data.closingDay !== data.dueDay;
const sameDayError = { error: 'O vencimento precisa ser em um dia diferente do fechamento.', path: ['dueDay'] };

const createCardSchema = z.object(cardFields).refine(sameDay, sameDayError);

const updateCardSchema = z
  .object({
    ...Object.fromEntries(Object.entries(cardFields).map(([key, schema]) => [key, schema.optional()])),
    status: z.enum(['active', 'inactive']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { error: 'Nada para atualizar.' })
  .refine(sameDay, sameDayError);

const listCardsSchema = z.object({ status: z.enum(['active', 'inactive', 'all']).default('active') });

const payInvoiceSchema = z.object({
  paymentDate: emptyToUndefined(isoDate('Data do pagamento')),
  accountId: emptyToUndefined(uuid('Conta')),
});

const createPurchaseSchema = z.object({
  creditCardId: uuid('Cartão'),
  categoryId: uuid('Categoria'),
  description: z.string({ error: 'Informe a descrição.' }).trim().min(2, { error: 'Descreva a compra.' }).max(140),
  // RN052
  totalAmount: positiveMoney('Valor'),
  purchaseDate: isoDate('Data da compra'),
  // RN053: número inteiro positivo de parcelas
  installmentsCount: z.coerce
    .number({ error: 'Informe o número de parcelas.' })
    .int({ error: 'O número de parcelas precisa ser inteiro.' })
    .min(1, { error: 'Pelo menos 1 parcela.' })
    .max(48, { error: 'No máximo 48 parcelas.' })
    .default(1),
});

const listPurchasesSchema = z.object({
  creditCardId: emptyToUndefined(uuid('Cartão')),
  status: z.enum(['active', 'canceled', 'all']).default('all'),
  page,
  limit,
});

module.exports = { createCardSchema, updateCardSchema, listCardsSchema, payInvoiceSchema, createPurchaseSchema, listPurchasesSchema };
