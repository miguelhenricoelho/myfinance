/** Data de hoje no formato YYYY-MM-DD, no fuso de São Paulo (evita virar o dia às 21h). */
const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

const pad = (n) => String(n).padStart(2, '0');

const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Primeiro e último dia de um mês: (2026, 12) -> ["2026-12-01", "2026-12-31"] */
const monthRange = (year, month) => [`${year}-${pad(month)}-01`, `${year}-${pad(month)}-${pad(daysInMonth(year, month))}`];

/** Soma meses a um par ano/mês: (2026, 11, 3) -> { year: 2027, month: 2 } */
const shiftMonth = (year, month, delta) => {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
};

/** Dia do mês ajustado a meses curtos: dia 31 em fevereiro vira 28 ou 29. */
const dateFor = (year, month, day) => `${year}-${pad(month)}-${pad(Math.min(day, daysInMonth(year, month)))}`;

const parts = (iso) => {
  const [year, month, day] = iso.split('-').map(Number);
  return { year, month, day };
};

const addDays = (iso, days) => {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

module.exports = { today, monthRange, shiftMonth, dateFor, daysInMonth, parts, addDays, pad };
