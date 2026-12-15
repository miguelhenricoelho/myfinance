/**
 * Cores dos bancos mais usados no Brasil.
 * Só a cor (nunca o logo): o quadrado da conta e o cartão ficam reconhecíveis de longe.
 * "match" são os trechos procurados no nome digitado, já sem acento e em minúsculas.
 */
export const BANKS = [
  { name: 'Nubank', color: '#820AD1', match: ['nubank', 'nu bank', 'nu pagamentos', 'roxinho'] },
  { name: 'Itaú', color: '#EC7000', match: ['itau', 'personnalite', 'iti'] },
  { name: 'Bradesco', color: '#CC092F', match: ['bradesco', 'next'] },
  { name: 'Banco do Brasil', color: '#F8D117', match: ['banco do brasil', 'bb ', 'bb'] },
  { name: 'Caixa', color: '#005CA9', match: ['caixa', 'cef'] },
  { name: 'Santander', color: '#EC0000', match: ['santander'] },
  { name: 'Inter', color: '#FF7A00', match: ['inter'] },
  { name: 'C6 Bank', color: '#242424', match: ['c6'] },
  { name: 'PicPay', color: '#11C76F', match: ['picpay'] },
  { name: 'Mercado Pago', color: '#00A0E3', match: ['mercado pago', 'mercadopago'] },
  { name: 'PagBank', color: '#1BB99A', match: ['pagbank', 'pagseguro'] },
  { name: 'BTG Pactual', color: '#0B2D50', match: ['btg'] },
  { name: 'XP', color: '#1B1B1B', match: ['xp investimentos', 'xp'] },
  { name: 'Neon', color: '#0FA4E6', match: ['neon'] },
  { name: 'Original', color: '#00A859', match: ['original'] },
  { name: 'Sicoob', color: '#003641', match: ['sicoob'] },
  { name: 'Sicredi', color: '#3FA110', match: ['sicredi'] },
  { name: 'Banrisul', color: '#004B8D', match: ['banrisul'] },
  { name: 'Banco do Nordeste', color: '#A4123F', match: ['banco do nordeste', 'bnb'] },
  { name: 'Safra', color: '#002D5A', match: ['safra'] },
  { name: 'Will Bank', color: '#FFD500', match: ['will bank', 'willbank'] },
  { name: 'Agibank', color: '#00A3E0', match: ['agibank', 'agi'] },
];

const normalize = (text = '') =>
  ` ${String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;

// Siglas curtas ("bb", "xp", "c6") só valem como palavra inteira, para "bbq" não virar Banco do Brasil
const hits = (haystack, needle) => {
  const term = needle.trim();
  return term.length <= 3 ? haystack.includes(` ${term} `) : haystack.includes(term);
};

/** Acha o banco pelo nome da conta ou da instituição. Devolve null se não reconhecer. */
export const findBank = (...texts) => {
  const haystack = normalize(texts.filter(Boolean).join(' '));
  if (!haystack.trim()) return null;
  return BANKS.find((bank) => bank.match.some((term) => hits(haystack, term))) || null;
};

/** Cor do texto/ícone por cima da cor do banco: escuro nas cores claras (amarelo), claro nas demais. */
export const readableOn = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.45 ? '#1a1917' : '#ffffff';
};

/** Variáveis para pintar o cartão da conta com a cor do banco, ou undefined (fica no papel padrão). */
export const bankStyle = (...texts) => {
  const bank = findBank(...texts);
  return bank ? { '--banco': bank.color, '--sobre-banco': readableOn(bank.color) } : undefined;
};
