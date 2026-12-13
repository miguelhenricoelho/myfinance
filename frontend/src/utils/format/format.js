// Valores monetários circulam em centavos inteiros (seção 7.1 do briefing).
// A API devolve números com 2 casas (ex.: 1350.5), que viram centavos antes de qualquer conta.

const number = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 1350.5 -> 135050 */
export const toCents = (value) => Math.round(Number(value || 0) * 100);

/** 1248035 -> { int: "12.480", cents: "35" } */
export const splitCents = (cents) => {
  const [int, dec] = number.format(Math.abs(cents) / 100).split(',');
  return { int: cents < 0 ? `−${int}` : int, cents: dec };
};

/** 1248035 -> "12.480,35" */
export const formatCents = (cents) => number.format(cents / 100);

/** 1350.5 -> "R$ 1.350,50" */
export const formatMoney = (value, { sign = false } = {}) => {
  const cents = toCents(value);
  const text = `R$ ${number.format(Math.abs(cents) / 100)}`;
  if (cents < 0) return `−${text}`;
  return sign && cents > 0 ? `+${text}` : text;
};

/** "1.350,50" | "1350.50" | "1350" -> "1350.50" (o formato que a API espera) */
export const parseMoneyInput = (text) => {
  const clean = String(text).trim().replace(/\s|R\$/g, '');
  if (!clean) return '';
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  return /^-?\d+(\.\d{1,2})?$/.test(normalized) ? normalized : null;
};

/** 1350.5 -> "1.350,50" (para preencher o campo ao editar) */
export const moneyToInput = (value) => number.format(Number(value || 0));

const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const fullDateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });

/** "2026-12-05" -> "05 dez" */
export const formatDay = (iso) => {
  if (!iso) return '';
  const parts = dateFmt.formatToParts(new Date(`${iso}T00:00:00Z`));
  const day = parts.find((p) => p.type === 'day')?.value;
  const month = parts.find((p) => p.type === 'month')?.value.replace('.', '');
  return `${day} ${month}`;
};

/** "2026-12-05" -> "05/12/2026" */
export const formatDate = (iso) => (iso ? fullDateFmt.format(new Date(`${iso}T00:00:00Z`)) : '');

/** Data de hoje (YYYY-MM-DD) no horário local */
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Primeiro e último dia do mês de uma data */
export const monthBounds = (date) => {
  const y = date.getFullYear();
  const m = date.getMonth();
  const last = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` };
};

/** "Dezembro 2026" */
export const monthLabel = (date) => {
  const text = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

/** 12480 -> "12,5 mil" (eixos dos gráficos) */
export const formatCompact = (value) => compact.format(value);

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "2026-12" -> "dez" | "2026-12-05" -> "05/12" */
export const formatPeriodKey = (key, { withYear = false } = {}) => {
  if (!key) return '';
  const [y, m, d] = key.split('-');
  if (d) return `${d}/${m}`;
  return withYear ? `${MONTHS[Number(m) - 1]} ${y.slice(2)}` : MONTHS[Number(m) - 1];
};
