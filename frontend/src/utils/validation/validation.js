// Mesmas regras do backend, para o usuário ver o erro antes de enviar.
// A validação que vale de verdade continua sendo a da API.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const validateEmail = (value) => {
  if (!value.trim()) return 'Informe o e-mail.';
  if (!EMAIL_RE.test(value.trim())) return 'E-mail inválido.';
  return '';
};

// RN002
export const validatePassword = (value) => {
  if (!value) return 'Informe a senha.';
  if (value.length < 8) return 'A senha precisa ter no mínimo 8 caracteres.';
  if (value.length > 72) return 'A senha pode ter no máximo 72 caracteres.';
  return '';
};

export const validateName = (value) => {
  if (value.trim().length < 2) return 'Informe seu nome.';
  return '';
};

/** Força de 0 a 4, só para dar um retorno visual enquanto a pessoa digita. */
export const passwordStrength = (value) => {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1;
  return Math.min(score, 4);
};
