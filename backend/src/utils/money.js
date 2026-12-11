/**
 * Valores monetários (seção 7.1 do briefing).
 * No banco: DECIMAL(14,2), que o Postgres devolve como texto ("1350.00").
 * No JavaScript: sempre centavos inteiros, para não haver erro de ponto flutuante.
 */

/** "1350.5" | 1350.5 | "1350,50" -> 135050 */
const toCents = (value) => {
  if (value === null || value === undefined || value === '') return 0;
  const text = String(value).trim().replace(',', '.');
  const negative = text.startsWith('-');
  const [int, dec = ''] = text.replace('-', '').split('.');
  const cents = Number(int || 0) * 100 + Number(dec.padEnd(2, '0').slice(0, 2));
  return negative ? -cents : cents;
};

/** 135050 -> "1350.50" (formato aceito pelo DECIMAL do Postgres) */
const fromCents = (cents) => {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const text = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
  return negative ? `-${text}` : text;
};

/** Converte para número com 2 casas na resposta da API: 135050 -> 1350.5 */
const centsToNumber = (cents) => Math.round(cents) / 100;

module.exports = { toCents, fromCents, centsToNumber };
