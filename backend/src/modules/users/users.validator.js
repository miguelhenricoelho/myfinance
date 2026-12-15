const { z, isoDate } = require('../../validators/common');

const nullableText = (schema) => z.preprocess((v) => (v === '' ? null : v), schema.nullable().optional());

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, { error: 'O nome precisa ter pelo menos 2 letras.' }).max(120).optional(),
    phone: nullableText(z.string().trim().regex(/^[0-9()+\-\s]{8,20}$/, { error: 'Telefone inválido.' })),
    birthDate: nullableText(isoDate('Data de nascimento')),
    // Lembrete de contas a vencer por e-mail
    notifyDueDates: z.boolean({ error: 'Valor inválido.' }).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { error: 'Nada para atualizar.' });

const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: 'Informe a senha atual.' }).min(1, { error: 'Informe a senha atual.' }),
    // RN002
    newPassword: z
      .string({ error: 'Informe a nova senha.' })
      .min(8, { error: 'A nova senha precisa ter no mínimo 8 caracteres.' })
      .max(72, { error: 'A senha pode ter no máximo 72 caracteres.' }),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    error: 'A nova senha precisa ser diferente da atual.',
    path: ['newPassword'],
  });

const passwordField = z.string({ error: 'Informe sua senha.' }).min(1, { error: 'Informe sua senha.' });

const changeEmailSchema = z.object({
  email: z
    .string({ error: 'Informe o novo e-mail.' })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'E-mail inválido.' }).max(160)),
  password: passwordField,
});

const deleteAccountSchema = z.object({ password: passwordField });

module.exports = { updateProfileSchema, changePasswordSchema, changeEmailSchema, deleteAccountSchema };
