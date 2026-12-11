const { z, money, emptyToUndefined } = require('../../validators/common');

const ACCOUNT_TYPES = ['checking', 'savings', 'wallet', 'digital', 'cash', 'other'];

const name = z
  .string({ error: 'Informe o nome da conta.' })
  .trim()
  .min(2, { error: 'O nome precisa ter pelo menos 2 letras.' })
  .max(80, { error: 'Nome muito longo.' });

const type = z.enum(ACCOUNT_TYPES, { error: 'Tipo de conta inválido.' });

const institution = emptyToUndefined(z.string().trim().max(80, { error: 'Nome da instituição muito longo.' }));

// RN014: saldo inicial obrigatório no cadastro (pode ser negativo, ex.: cheque especial)
const createAccountSchema = z.object({
  name,
  type,
  institution,
  initialBalance: money('Saldo inicial'),
});

const updateAccountSchema = z
  .object({
    name: name.optional(),
    type: type.optional(),
    institution: z.preprocess((v) => (v === '' ? null : v), z.string().trim().max(80).nullable().optional()),
    initialBalance: money('Saldo inicial').optional(),
    status: z.enum(['active', 'inactive'], { error: 'Status inválido.' }).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { error: 'Nada para atualizar.' });

const listAccountsSchema = z.object({
  status: z.enum(['active', 'inactive', 'all']).default('all'),
});

module.exports = { ACCOUNT_TYPES, createAccountSchema, updateAccountSchema, listAccountsSchema };
