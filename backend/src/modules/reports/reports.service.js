const { QueryTypes, Op } = require('sequelize');
const { sequelize, Transaction, Account, Category, FinancialMovement } = require('../../database');
const { toCents, centsToNumber } = require('../../utils/money');
const { displayStatus } = require('../transactions/transactions.service');

const money = (value) => centsToNumber(toCents(value));

/** Agrupa por mês quando o período passa de ~2 meses; senão, por dia. */
const bucketOf = (from, to) => ((new Date(to) - new Date(from)) / 86400000 > 62 ? 'month' : 'day');

/**
 * Relatório de receitas ou de despesas (seção 4.13).
 * Usa a data de competência e separa realizado de previsto (RN077).
 * Cancelados ficam de fora dos totais.
 */
const transactionsReport = async (userId, type, { from, to, accountId, categoryId }) => {
  const where = {
    userId, // RN075
    type,
    competenceDate: { [Op.between]: [from, to] },
    ...(accountId && { accountId }),
    ...(categoryId && { categoryId }),
  };
  const settled = type === 'income' ? 'received' : 'paid';

  const rows = await Transaction.findAll({
    where,
    include: [
      { model: Account, as: 'account', attributes: ['id', 'name'] },
      { model: Category, as: 'category', attributes: ['id', 'name', 'color', 'icon'] },
    ],
    order: [
      ['competenceDate', 'ASC'],
      ['createdAt', 'ASC'],
    ],
  });

  const items = rows.map((t) => ({
    id: t.id,
    competenceDate: t.competenceDate,
    dueDate: t.dueDate,
    paymentDate: t.paymentDate,
    description: t.description,
    category: t.category?.name,
    categoryColor: t.category?.color,
    categoryIcon: t.category?.icon,
    categoryId: t.category?.id,
    account: t.account?.name,
    status: t.status,
    displayStatus: displayStatus(t),
    amount: money(t.amount),
  }));

  const active = items.filter((i) => i.status !== 'canceled');
  const sum = (list) => list.reduce((acc, i) => acc + toCents(i.amount), 0);

  const realized = active.filter((i) => i.status === settled);
  const pending = active.filter((i) => i.status === 'pending');

  // Por categoria
  const byCategoryMap = new Map();
  for (const i of active) {
    const entry = byCategoryMap.get(i.categoryId) || { name: i.category, color: i.categoryColor, icon: i.categoryIcon, realized: 0, pending: 0, count: 0 };
    entry[i.status === settled ? 'realized' : 'pending'] += toCents(i.amount);
    entry.count += 1;
    byCategoryMap.set(i.categoryId, entry);
  }
  const totalCents = sum(active);
  const byCategory = [...byCategoryMap.values()]
    .map((c) => ({
      ...c,
      total: centsToNumber(c.realized + c.pending),
      share: totalCents ? Math.round(((c.realized + c.pending) / totalCents) * 1000) / 10 : 0,
      realized: centsToNumber(c.realized),
      pending: centsToNumber(c.pending),
    }))
    .sort((a, b) => b.total - a.total);

  // Por período
  const bucket = bucketOf(from, to);
  const keyOf = (date) => (bucket === 'month' ? date.slice(0, 7) : date);
  const byPeriodMap = new Map();
  for (const i of active) {
    const key = keyOf(i.competenceDate);
    const entry = byPeriodMap.get(key) || { key, realized: 0, pending: 0 };
    entry[i.status === settled ? 'realized' : 'pending'] += toCents(i.amount);
    byPeriodMap.set(key, entry);
  }
  const byPeriod = [...byPeriodMap.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((p) => ({ key: p.key, realized: centsToNumber(p.realized), pending: centsToNumber(p.pending) }));

  return {
    type,
    period: { from, to, bucket },
    totals: {
      realized: centsToNumber(sum(realized)),
      pending: centsToNumber(sum(pending)),
      total: centsToNumber(totalCents),
      count: active.length,
      canceled: items.length - active.length,
    },
    byCategory,
    byPeriod,
    // "Maiores despesas" (ou receitas) do período
    top: [...active].sort((a, b) => b.amount - a.amount).slice(0, 5),
    items,
  };
};

/**
 * Fluxo de caixa: só o que de fato entrou e saiu (movimentações).
 * Saldo inicial do período = saldos iniciais das contas + movimentações antes de "from".
 */
const cashFlow = async (userId, { from, to, accountId }) => {
  const accountWhere = { userId, ...(accountId ? { id: accountId } : { status: 'active' }) };
  const accounts = await Account.findAll({ where: accountWhere, attributes: ['id', 'initialBalance'] });
  const ids = accounts.map((a) => a.id);
  const initialCents = accounts.reduce((acc, a) => acc + toCents(a.initialBalance), 0);

  if (!ids.length) {
    return { period: { from, to, bucket: bucketOf(from, to) }, openingBalance: 0, inflows: 0, outflows: 0, net: 0, closingBalance: 0, series: [], items: [] };
  }

  const [before] = await sequelize.query(
    `SELECT COALESCE(SUM(CASE WHEN type = 'in' THEN amount ELSE -amount END), 0) AS net
       FROM financial_movements
      WHERE user_id = :userId AND account_id IN (:ids) AND movement_date < :from`,
    { replacements: { userId, ids, from }, type: QueryTypes.SELECT },
  );

  const movements = await FinancialMovement.findAll({
    where: { userId, accountId: { [Op.in]: ids }, movementDate: { [Op.between]: [from, to] } },
    include: [
      { model: Account, as: 'account', attributes: ['name'] },
      { model: Transaction, as: 'transaction', attributes: ['description'], include: [{ model: Category, as: 'category', attributes: ['name'] }] },
    ],
    order: [
      ['movementDate', 'ASC'],
      ['createdAt', 'ASC'],
    ],
  });

  const opening = initialCents + toCents(before.net);
  let running = opening;
  let inflows = 0;
  let outflows = 0;

  const bucket = bucketOf(from, to);
  const seriesMap = new Map();

  const items = movements.map((m) => {
    const cents = toCents(m.amount);
    if (m.type === 'in') {
      inflows += cents;
      running += cents;
    } else {
      outflows += cents;
      running -= cents;
    }
    const key = bucket === 'month' ? m.movementDate.slice(0, 7) : m.movementDate;
    const entry = seriesMap.get(key) || { key, inflows: 0, outflows: 0, balance: 0 };
    entry[m.type === 'in' ? 'inflows' : 'outflows'] += cents;
    entry.balance = running;
    seriesMap.set(key, entry);

    return {
      id: m.id,
      date: m.movementDate,
      type: m.type,
      description: m.description || m.transaction?.description,
      category: m.transaction?.category?.name || null,
      account: m.account?.name,
      amount: centsToNumber(cents),
      balance: centsToNumber(running),
    };
  });

  return {
    period: { from, to, bucket },
    openingBalance: centsToNumber(opening),
    inflows: centsToNumber(inflows),
    outflows: centsToNumber(outflows),
    net: centsToNumber(inflows - outflows),
    closingBalance: centsToNumber(opening + inflows - outflows),
    series: [...seriesMap.values()].map((s) => ({
      key: s.key,
      inflows: centsToNumber(s.inflows),
      outflows: centsToNumber(s.outflows),
      balance: centsToNumber(s.balance),
    })),
    items,
  };
};

/* ---------- Exportação CSV (RN078: respeita os mesmos filtros) ---------- */

const STATUS_LABELS = { pending: 'Pendente', overdue: 'Vencida', paid: 'Paga', received: 'Recebida', canceled: 'Cancelada' };

const csvValue = (value) => {
  if (value === null || value === undefined) return '';
  // Números e datas já formatados por nós não precisam de proteção
  if (typeof value === 'object' && 'raw' in value) return value.raw;
  const text = String(value);
  // Evita que planilhas executem fórmulas vindas dos dados (CSV injection)
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

// Formato brasileiro: separador ";" e vírgula decimal, que o Excel abre direto
const csvMoney = (n) => ({ raw: n.toFixed(2).replace('.', ',') });
const csvDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const toCsv = (header, rows) => `﻿${[header, ...rows].map((r) => r.map(csvValue).join(';')).join('\r\n')}\r\n`;

const exportCsv = async (userId, { report, ...filters }) => {
  if (report === 'cash-flow') {
    const data = await cashFlow(userId, filters);
    const rows = data.items.map((i) => [csvDate(i.date), i.description, i.category, i.account, i.type === 'in' ? 'Entrada' : 'Saída', csvMoney(i.type === 'in' ? i.amount : -i.amount), csvMoney(i.balance)]);
    rows.unshift(['', 'Saldo inicial do período', '', '', '', '', csvMoney(data.openingBalance)]);
    return {
      filename: `fluxo-de-caixa_${filters.from}_${filters.to}.csv`,
      content: toCsv(['Data', 'Descrição', 'Categoria', 'Conta', 'Tipo', 'Valor', 'Saldo'], rows),
    };
  }

  const type = report === 'income' ? 'income' : 'expense';
  const data = await transactionsReport(userId, type, filters);
  const rows = data.items.map((i) => [
    csvDate(i.competenceDate),
    i.description,
    i.category,
    i.account,
    STATUS_LABELS[i.displayStatus],
    csvDate(i.dueDate),
    csvDate(i.paymentDate),
    csvMoney(i.amount),
  ]);

  return {
    filename: `${report === 'income' ? 'receitas' : 'despesas'}_${filters.from}_${filters.to}.csv`,
    content: toCsv(['Competência', 'Descrição', 'Categoria', 'Conta', 'Status', 'Vencimento', 'Pagamento', 'Valor'], rows),
  };
};

module.exports = { transactionsReport, cashFlow, exportCsv };
