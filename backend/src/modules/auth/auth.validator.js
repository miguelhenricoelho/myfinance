const { z } = require('zod');

const email = z
  .string({ error: 'Informe o e-mail.' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'E-mail inválido.' }).max(160, { error: 'E-mail muito longo.' }));

// RN002: senha com no mínimo 8 caracteres (72 é o limite do bcrypt)
const password = z
  .string({ error: 'Informe a senha.' })
  .min(8, { error: 'A senha precisa ter no mínimo 8 caracteres.' })
  .max(72, { error: 'A senha pode ter no máximo 72 caracteres.' });

const optionalText = (schema) =>
  z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), schema.optional());

const registerSchema = z.object({
  name: z
    .string({ error: 'Informe o nome.' })
    .trim()
    .min(2, { error: 'O nome precisa ter pelo menos 2 letras.' })
    .max(120, { error: 'Nome muito longo.' }),
  email,
  password,
  phone: optionalText(
    z.string().trim().regex(/^[0-9()+\-\s]{8,20}$/, { error: 'Telefone inválido.' }),
  ),
  birthDate: optionalText(
    z.iso
      .date({ error: 'Data de nascimento inválida.' })
      .refine((value) => new Date(value) < new Date(), { error: 'A data de nascimento precisa estar no passado.' }),
  ),
});

const loginSchema = z.object({
  email,
  password: z.string({ error: 'Informe a senha.' }).min(1, { error: 'Informe a senha.' }).max(72),
});

const tokenSchema = z.object({
  token: z.string({ error: 'Link inválido.' }).trim().min(20, { error: 'Link inválido.' }).max(200),
});

const emailOnlySchema = z.object({ email });

const resetPasswordSchema = tokenSchema.extend({ password });

module.exports = { registerSchema, loginSchema, tokenSchema, emailOnlySchema, resetPasswordSchema, password };
