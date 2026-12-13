const { z } = require('../../validators/common');

const now = () => new Date();

// RN009: mês e ano selecionados (padrão: mês atual)
const monthSchema = z.object({
  month: z.coerce.number().int().min(1).max(12).default(() => now().getMonth() + 1),
  year: z.coerce.number().int().min(2000).max(2100).default(() => now().getFullYear()),
});

const seriesSchema = monthSchema.extend({
  months: z.coerce.number().int().min(1).max(24).default(6),
});

const limitSchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(6),
});

module.exports = { monthSchema, seriesSchema, limitSchema };
