// Valores monetários circulam em centavos inteiros (seção 7.1 do briefing)

const number = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 1248035 -> { int: "12.480", cents: "35" } */
export const splitCents = (cents) => {
  const [int, dec] = number.format(cents / 100).split(',');
  return { int, cents: dec };
};

/** 1248035 -> "12.480,35" */
export const formatCents = (cents) => number.format(cents / 100);
