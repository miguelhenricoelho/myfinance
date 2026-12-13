import { monthBounds, todayISO } from '../../utils/format/format';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Períodos prontos do filtro de relatórios. */
export const PERIODS = [
  { value: 'month', label: 'Este mês', range: () => monthBounds(new Date()) },
  {
    value: 'last-month',
    label: 'Mês passado',
    range: () => {
      const d = new Date();
      return monthBounds(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    },
  },
  {
    value: '3-months',
    label: 'Últimos 3 meses',
    range: () => {
      const d = new Date();
      return { from: iso(new Date(d.getFullYear(), d.getMonth() - 2, 1)), to: monthBounds(d).to };
    },
  },
  {
    value: '6-months',
    label: 'Últimos 6 meses',
    range: () => {
      const d = new Date();
      return { from: iso(new Date(d.getFullYear(), d.getMonth() - 5, 1)), to: monthBounds(d).to };
    },
  },
  { value: 'year', label: 'Este ano', range: () => ({ from: `${new Date().getFullYear()}-01-01`, to: `${new Date().getFullYear()}-12-31` }) },
  { value: 'custom', label: 'Personalizado', range: () => ({ from: monthBounds(new Date()).from, to: todayISO() }) },
];

export const rangeOf = (value) => PERIODS.find((p) => p.value === value).range();
