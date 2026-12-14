import { findBank, readableOn } from '../../utils/banks/banks';

export const DEFAULT_CARD_COLOR = '#0E3B2E';

// Cores para escolher à mão (além da cor do banco, sugerida automaticamente)
export const CARD_COLORS = ['#0E3B2E', '#820AD1', '#EC7000', '#CC092F', '#005CA9', '#242424', '#11C76F', '#B8862A'];

export const cardColor = (card) => card.color || findBank(card.institution, card.name)?.color || DEFAULT_CARD_COLOR;

/** Cor do texto por cima do cartão */
export const cardInk = (card) => readableOn(cardColor(card));

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const invoiceName = (invoice) => `${MONTHS[invoice.referenceMonth - 1]} de ${invoice.referenceYear}`;
export const invoiceShort = (invoice) => `${SHORT[invoice.referenceMonth - 1]} ${String(invoice.referenceYear).slice(2)}`;

/** Em qual fatura cai uma compra feita nessa data (mesma regra do back: RN047 e RN048) */
export const referenceFor = (closingDay, isoDate) => {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day <= Math.min(closingDay, lastDay)) return { referenceYear: year, referenceMonth: month };
  return month === 12 ? { referenceYear: year + 1, referenceMonth: 1 } : { referenceYear: year, referenceMonth: month + 1 };
};
