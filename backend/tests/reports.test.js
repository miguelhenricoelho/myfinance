const { sequelize } = require('../src/database');
const { cleanDatabase, signUp, defaultCategory } = require('./helpers');

let me;
let account;
let moradia;
let alimentacao;
let salario;

const expense = (data) =>
  me.post('/api/transactions', { type: 'expense', accountId: account.id, categoryId: moradia.id, ...data });
const income = (data) =>
  me.post('/api/transactions', { type: 'income', accountId: account.id, categoryId: salario.id, ...data });

beforeAll(async () => {
  moradia = await defaultCategory('Moradia', 'expense');
  alimentacao = await defaultCategory('Alimentação', 'expense');
  salario = await defaultCategory('Salário', 'income');
});

beforeEach(async () => {
  await cleanDatabase();
  me = await signUp();
  ({ body: account } = await me.post('/api/accounts', { name: 'Nubank', type: 'digital', initialBalance: 1000 }));

  // Novembro
  await income({ description: 'Salário nov', amount: 4000, competenceDate: '2026-11-05', settled: true, paymentDate: '2026-11-05' });
  await expense({ description: 'Aluguel nov', amount: 1500, competenceDate: '2026-11-10', settled: true, paymentDate: '2026-11-10' });
  // Dezembro
  await income({ description: 'Salário dez', amount: 4200, competenceDate: '2026-12-05', settled: true, paymentDate: '2026-12-05' });
  await income({ description: '=Freela pendente', amount: 750, competenceDate: '2026-12-08' });
  await expense({ description: 'Aluguel dez', amount: 1500, competenceDate: '2026-12-10', settled: true, paymentDate: '2026-12-10' });
  await expense({ description: 'Mercado', amount: 500, competenceDate: '2026-12-11', categoryId: alimentacao.id, settled: true, paymentDate: '2026-12-11' });
  await expense({ description: 'Energia', amount: 200, competenceDate: '2026-12-02', dueDate: '2020-01-01' });
  const { body: canceled } = await expense({ description: 'Cancelada', amount: 999, competenceDate: '2026-12-03', settled: true, paymentDate: '2026-12-03' });
  await me.patch(`/api/transactions/${canceled.id}/cancel`);
});

afterAll(async () => {
  await cleanDatabase();
  await sequelize.close();
});

describe('Dashboard', () => {
  it('RN009, RN010 e RN011: indicadores do mês escolhido', async () => {
    const { body } = await me.get('/api/dashboard/summary?month=12&year=2026');

    expect(body.income).toEqual({ realized: 4200, pending: 750 });
    expect(body.expense).toEqual({ realized: 2000, pending: 200 });
    expect(body.result).toBe(2200);
    // 1000 + 4000 − 1500 + 4200 − 1500 − 500 (a cancelada entra e sai: estorno)
    expect(body.totalBalance).toBe(5700);
    expect(body.overdue).toEqual({ count: 1, total: 200 });
  });

  it('compara receitas e despesas mês a mês, sem contar canceladas', async () => {
    const { body } = await me.get('/api/dashboard/monthly-comparison?month=12&year=2026&months=2');

    expect(body.items).toEqual([
      expect.objectContaining({ key: '2026-11', income: 4000, expense: 1500, result: 2500 }),
      expect.objectContaining({ key: '2026-12', income: 4200, expense: 2000, incomePending: 750, expensePending: 200 }),
    ]);
  });

  it('agrupa as despesas pagas do mês por categoria, da maior para a menor', async () => {
    const { body } = await me.get('/api/dashboard/expenses-by-category?month=12&year=2026');

    expect(body.total).toBe(2000);
    expect(body.items.map((i) => [i.name, i.total, i.share])).toEqual([
      ['Moradia', 1500, 75],
      ['Alimentação', 500, 25],
    ]);
  });

  it('mostra a evolução do saldo no fim de cada mês', async () => {
    const { body } = await me.get('/api/dashboard/cash-flow?month=12&year=2026&months=3');

    expect(body.items.map((i) => [i.key, i.balance])).toEqual([
      ['2026-10', 1000],
      ['2026-11', 3500],
      ['2026-12', 5700],
    ]);
  });

  it('lista as próximas contas a vencer começando pelas vencidas', async () => {
    const { body } = await me.get('/api/dashboard/upcoming');
    expect(body.items[0]).toMatchObject({ description: 'Energia', displayStatus: 'overdue' });
  });

  it('RN008: outro usuário vê o painel zerado', async () => {
    const other = await signUp();
    const { body } = await other.get('/api/dashboard/summary?month=12&year=2026');

    expect(body.totalBalance).toBe(0);
    expect(body.transactions).toBe(0);
  });
});

describe('Relatórios', () => {
  it('RN077: relatório de despesas separa realizado de previsto e ignora canceladas', async () => {
    const { body } = await me.get('/api/reports/expenses?from=2026-12-01&to=2026-12-31');

    expect(body.totals).toMatchObject({ realized: 2000, pending: 200, total: 2200, count: 3, canceled: 1 });
    expect(body.top[0].description).toBe('Aluguel dez');
  });

  it('RN076: filtros de período, conta e categoria funcionam juntos', async () => {
    const { body: other } = await me.post('/api/accounts', { name: 'Itaú', type: 'checking', initialBalance: 0 });
    await expense({ description: 'Feira no Itaú', amount: 80, competenceDate: '2026-12-12', categoryId: alimentacao.id, accountId: other.id });

    const { body } = await me.get(
      `/api/reports/expenses?from=2026-11-01&to=2026-12-31&accountId=${account.id}&categoryId=${alimentacao.id}`,
    );

    expect(body.items.map((i) => i.description)).toEqual(['Mercado']);
  });

  it('relatório de receitas agrupa por período', async () => {
    const { body } = await me.get('/api/reports/income?from=2026-11-01&to=2026-12-31');

    expect(body.totals).toMatchObject({ realized: 8200, pending: 750 });
    expect(body.byPeriod.map((p) => p.key)).toEqual(['2026-11-05', '2026-12-05', '2026-12-08']);
  });

  it('fluxo de caixa: saldo inicial, entradas, saídas e saldo final do período', async () => {
    const { body } = await me.get('/api/reports/cash-flow?from=2026-12-01&to=2026-12-31');

    // A cancelada aparece como saída e estorno, então se anula
    expect(body.openingBalance).toBe(3500);
    expect(body.closingBalance).toBe(5700);
    expect(body.net).toBe(2200);
  });

  it('RN078: o CSV sai com os mesmos filtros, em formato brasileiro e protegido contra fórmulas', async () => {
    const res = await me.get('/api/reports/export/csv?report=income&from=2026-12-01&to=2026-12-31');
    const lines = res.text.replace('﻿', '').trim().split('\r\n');

    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('receitas_2026-12-01_2026-12-31.csv');
    expect(lines[0]).toBe('Competência;Descrição;Categoria;Conta;Status;Vencimento;Pagamento;Valor');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('05/12/2026;Salário dez;Salário;Nubank;Recebida;;05/12/2026;4200,00');
    expect(lines[2]).toContain("'=Freela pendente");
  });

  it('CSV do fluxo de caixa mantém o sinal das saídas', async () => {
    const res = await me.get('/api/reports/export/csv?report=cash-flow&from=2026-12-10&to=2026-12-10');
    expect(res.text).toContain('Aluguel dez;Moradia;Nubank;Saída;-1500,00');
  });

  it('valida o período', async () => {
    const res = await me.get('/api/reports/expenses?from=2026-12-31&to=2026-12-01');
    expect(res.status).toBe(422);
  });
});
