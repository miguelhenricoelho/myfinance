const { z } = require('zod');

const uuid = (label = 'ID') => z.uuid({ error: `${label} inválido.` });

// Aceita 1350.5, "1350.50" ou "1350,50" e devolve texto com 2 casas
const money = (label = 'Valor') =>
  z
    .union([z.number(), z.string()], { error: `Informe o ${label.toLowerCase()}.` })
    .transform((value) => String(value).trim().replace(',', '.'))
    .refine((value) => /^-?\d{1,12}(\.\d{1,2})?$/.test(value), { error: `${label} inválido.` });

const positiveMoney = (label = 'Valor') =>
  money(label).refine((value) => Number(value) > 0, { error: `O ${label.toLowerCase()} deve ser maior que zero.` });

const isoDate = (label = 'Data') => z.iso.date({ error: `${label} inválida.` });

const emptyToUndefined = (schema) =>
  z.preprocess((value) => (value === '' || value === null ? undefined : value), schema.optional());

const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(100).default(20);

module.exports = { z, uuid, money, positiveMoney, isoDate, emptyToUndefined, page, limit };
