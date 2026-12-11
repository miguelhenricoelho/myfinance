/** Data de hoje no formato YYYY-MM-DD, no fuso de São Paulo (evita virar o dia às 21h). */
const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

/** Primeiro e último dia de um mês: (2026, 12) -> ["2026-12-01", "2026-12-31"] */
const monthRange = (year, month) => {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, '0');
  return [`${year}-${mm}-01`, `${year}-${mm}-${String(last).padStart(2, '0')}`];
};

module.exports = { today, monthRange };
