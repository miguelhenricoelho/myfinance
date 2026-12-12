const { sequelize } = require('../src/database');
const { cleanDatabase, signUp, defaultCategory } = require('./helpers');
const { today } = require('../src/utils/dates');

let me;
let nubank;
let itau;

const balanceOf = async (id) => (await me.get(`/api/accounts/${id}/balance`)).body.balance;

beforeEach(async () => {
  await cleanDatabase();
  me = await signUp();
  ({ body: nubank } = await me.post('/api/accounts', { name: 'Nubank', type: 'digital', initialBalance: 1000 }));
  ({ body: itau } = await me.post('/api/accounts', { name: 'Itaú', type: 'checking', initialBalance: 200 }));
});

afterAll(async () => {
  await cleanDatabase();
  await sequelize.close();
});

describe('Transferências', () => {
  const transfer = (data = {}) =>
    me.post('/api/transfers', { sourceAccountId: nubank.id, destinationAccountId: itau.id, amount: 300, ...data });

  it('RN060: tira da origem e coloca no destino', async () => {
    const res = await transfer();

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ amount: 300, status: 'completed', source: { name: 'Nubank' }, destination: { name: 'Itaú' } });
    expect(await balanceOf(nubank.id)).toBe(700);
    expect(await balanceOf(itau.id)).toBe(500);
  });

  it('RN058 e RN059: origem diferente do destino e valor positivo', async () => {
    expect((await transfer({ destinationAccountId: nubank.id })).status).toBe(422);
    expect((await transfer({ amount: 0 })).status).toBe(422);
  });

  it('RN017 e RN062: não aparece como receita nem despesa', async () => {
    await transfer();
    const summary = await me.get('/api/transactions');
    const expenses = await me.get(`/api/reports/expenses?from=${today().slice(0, 4)}-01-01&to=${today()}`);

    expect(summary.body.summary.income.realized).toBe(0);
    expect(summary.body.summary.expense.realized).toBe(0);
    expect(expenses.body.totals.total).toBe(0);
  });

  it('o saldo total não muda com uma transferência entre contas próprias', async () => {
    const before = (await me.get('/api/accounts')).body.totalBalance;
    await transfer();
    const after = (await me.get('/api/accounts')).body.totalBalance;

    expect(after).toBe(before);
  });

  it('cancelar devolve o dinheiro para as duas contas', async () => {
    const { body } = await transfer();
    const res = await me.del(`/api/transfers/${body.id}`);

    expect(res.body.status).toBe('canceled');
    expect(await balanceOf(nubank.id)).toBe(1000);
    expect(await balanceOf(itau.id)).toBe(200);
    expect((await me.del(`/api/transfers/${body.id}`)).status).toBe(409);
  });

  it('não usa conta desativada nem de outra pessoa', async () => {
    const other = await signUp();
    const { body: alheia } = await other.post('/api/accounts', { name: 'Alheia', type: 'cash', initialBalance: 50 });
    await me.put(`/api/accounts/${itau.id}`, { status: 'inactive' });

    expect((await transfer()).status).toBe(422);
    expect((await transfer({ destinationAccountId: alheia.id })).status).toBe(422);
  });
});

describe('Metas', () => {
  const createGoal = (data = {}) => me.post('/api/goals', { name: 'Notebook', targetAmount: 5000, ...data });

  it('RN063: valor desejado maior que zero', async () => {
    expect((await createGoal({ targetAmount: 0 })).status).toBe(422);
  });

  it('RN064 e RN066: calcula o progresso a partir dos aportes e retiradas', async () => {
    const { body: goal } = await createGoal();
    await me.post(`/api/goals/${goal.id}/contributions`, { type: 'deposit', amount: 2000 });
    const res = await me.post(`/api/goals/${goal.id}/contributions`, { type: 'withdrawal', amount: 500 });

    expect(res.body).toMatchObject({ savedAmount: 1500, remainingAmount: 3500, progress: 30, status: 'active' });
  });

  it('RN065 e RN067: passa a "concluída" e a barra para em 100%', async () => {
    const { body: goal } = await createGoal();
    const res = await me.post(`/api/goals/${goal.id}/contributions`, { type: 'deposit', amount: 6000 });

    expect(res.body).toMatchObject({ status: 'completed', progress: 120, progressDisplay: 100 });
  });

  it('volta a "ativa" se uma retirada deixar abaixo do valor', async () => {
    const { body: goal } = await createGoal();
    await me.post(`/api/goals/${goal.id}/contributions`, { type: 'deposit', amount: 5000 });
    const res = await me.post(`/api/goals/${goal.id}/contributions`, { type: 'withdrawal', amount: 100 });

    expect(res.body.status).toBe('active');
  });

  it('não deixa retirar mais do que está guardado', async () => {
    const { body: goal } = await createGoal();
    await me.post(`/api/goals/${goal.id}/contributions`, { type: 'deposit', amount: 100 });
    const res = await me.post(`/api/goals/${goal.id}/contributions`, { type: 'withdrawal', amount: 101 });

    expect(res.status).toBe(422);
  });

  it('RN068: guarda o histórico de aportes e retiradas', async () => {
    const { body: goal } = await createGoal();
    await me.post(`/api/goals/${goal.id}/contributions`, { type: 'deposit', amount: 100, description: 'Primeiro aporte' });
    const { body } = await me.get(`/api/goals/${goal.id}/history`);

    expect(body.items).toEqual([expect.objectContaining({ type: 'deposit', amount: 100, description: 'Primeiro aporte' })]);
  });

  it('arquivar mantém a meta e bloqueia novos aportes', async () => {
    const { body: goal } = await createGoal();
    await me.del(`/api/goals/${goal.id}`);
    const res = await me.post(`/api/goals/${goal.id}/contributions`, { type: 'deposit', amount: 10 });

    expect(res.status).toBe(409);
    expect((await me.get(`/api/goals/${goal.id}`)).body.status).toBe('archived');
  });
});

describe('Orçamentos', () => {
  let alimentacao;
  let lazer;
  let salario;

  beforeAll(async () => {
    alimentacao = await defaultCategory('Alimentação', 'expense');
    lazer = await defaultCategory('Lazer', 'expense');
    salario = await defaultCategory('Salário', 'income');
  });

  const expense = (categoryId, amount, settled = true) =>
    me.post('/api/transactions', {
      type: 'expense',
      description: 'Gasto',
      amount,
      accountId: nubank.id,
      categoryId,
      competenceDate: '2026-12-05',
      settled,
      paymentDate: settled ? '2026-12-05' : undefined,
    });

  const createBudget = (items, month = 12) => me.post('/api/budgets', { month, year: 2026, items });

  it('RN071, RN072 e RN073: só despesas pagas contam; alerta aos 80% e aviso ao estourar', async () => {
    await expense(alimentacao.id, 650);
    await expense(alimentacao.id, 300, false); // pendente: não conta
    await expense(lazer.id, 350);

    const { body } = await createBudget([
      { categoryId: alimentacao.id, limitAmount: 800 },
      { categoryId: lazer.id, limitAmount: 300 },
    ]);

    const byName = Object.fromEntries(body.items.map((i) => [i.name, i]));
    expect(byName['Alimentação']).toMatchObject({ spent: 650, percent: 81.3, state: 'alert', available: 150 });
    expect(byName.Lazer).toMatchObject({ spent: 350, state: 'over', available: -50 });
    expect(body.totals).toMatchObject({ limit: 1100, spent: 1000, alerts: 1, over: 1 });
  });

  it('RN069: um orçamento por mês', async () => {
    await createBudget([{ categoryId: alimentacao.id, limitAmount: 800 }]);
    const res = await createBudget([{ categoryId: lazer.id, limitAmount: 300 }]);

    expect(res.status).toBe(409);
  });

  it('só aceita categorias de despesa e limites positivos', async () => {
    expect((await createBudget([{ categoryId: salario.id, limitAmount: 100 }])).status).toBe(422);
    expect((await createBudget([{ categoryId: lazer.id, limitAmount: 0 }])).status).toBe(422);
  });

  it('RN074: guarda o histórico para comparar meses', async () => {
    await createBudget([{ categoryId: alimentacao.id, limitAmount: 800 }], 11);
    await createBudget([{ categoryId: alimentacao.id, limitAmount: 900 }], 12);
    const { body } = await me.get('/api/budgets?year=2026');

    expect(body.items.map((b) => [b.month, b.totals.limit])).toEqual([
      [12, 900],
      [11, 800],
    ]);
  });

  it('editar substitui os limites do mês', async () => {
    const { body: budget } = await createBudget([{ categoryId: alimentacao.id, limitAmount: 800 }]);
    const res = await me.put(`/api/budgets/${budget.id}`, { items: [{ categoryId: lazer.id, limitAmount: 250 }] });

    expect(res.body.items.map((i) => i.name)).toEqual(['Lazer']);
  });

  it('o painel mostra os alertas do orçamento do mês', async () => {
    await expense(lazer.id, 280);
    await createBudget([{ categoryId: lazer.id, limitAmount: 300 }]);
    const { body } = await me.get('/api/dashboard/summary?month=12&year=2026');

    expect(body.budget.alerts).toEqual([expect.objectContaining({ name: 'Lazer', state: 'alert' })]);
  });
});
