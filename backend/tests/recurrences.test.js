const { sequelize, Transaction } = require('../src/database');
const { cleanDatabase, signUp, defaultCategory } = require('./helpers');
const { today, addDays } = require('../src/utils/dates');
const { generateDue, firstOnOrAfter } = require('../src/modules/recurrences/recurrences.service');

let me;
let account;
let moradia;

const create = (data = {}) =>
  me.post('/api/recurrences', {
    description: 'Aluguel',
    amount: 1200,
    accountId: account.id,
    categoryId: moradia.id,
    frequency: 'monthly',
    startDate: addDays(today(), -70),
    ...data,
  });

const occurrences = (recurrenceId) => Transaction.findAll({ where: { recurrenceId }, order: [['competenceDate', 'ASC']] });

beforeEach(async () => {
  await cleanDatabase();
  me = await signUp();
  moradia = await defaultCategory('Moradia', 'expense');
  ({ body: account } = await me.post('/api/accounts', { name: 'Itaú', type: 'checking', initialBalance: 5000 }));
});

afterAll(async () => {
  await cleanDatabase();
  await sequelize.close();
});

describe('Calendário', () => {
  it('respeita a frequência e os meses curtos', () => {
    const monthly = { frequency: 'monthly', startDate: '2026-01-31', dueDay: 31 };
    expect(firstOnOrAfter(monthly, '2026-02-01')).toBe('2026-02-28');
    expect(firstOnOrAfter(monthly, '2026-03-01')).toBe('2026-03-31');

    const weekly = { frequency: 'weekly', startDate: '2026-03-02' };
    expect(firstOnOrAfter(weekly, '2026-03-03')).toBe('2026-03-09');

    const quarterly = { frequency: 'quarterly', startDate: '2026-01-10', dueDay: 10 };
    expect(firstOnOrAfter(quarterly, '2026-01-11')).toBe('2026-04-10');
  });
});

describe('Despesas recorrentes', () => {
  it('RN040: lança as ocorrências até 30 dias à frente, como despesas pendentes', async () => {
    const res = await create();
    expect(res.status).toBe(201);

    const rows = await occurrences(res.body.id);
    // ~70 dias para trás + 30 à frente: 3 ou 4 meses, dependendo do dia
    expect(rows.length).toBeGreaterThanOrEqual(3);
    expect(rows.every((t) => t.status === 'pending' && t.type === 'expense')).toBe(true);
    expect(rows.every((t) => t.competenceDate <= addDays(today(), 30))).toBe(true);
    expect(res.body.upcoming.length).toBeGreaterThan(0);
  });

  it('RN041: gerar de novo não duplica nada', async () => {
    const { body } = await create();
    const before = (await occurrences(body.id)).length;

    await Promise.all([generateDue(), generateDue(), me.get('/api/transactions'), me.get('/api/recurrences')]);
    expect((await occurrences(body.id)).length).toBe(before);
  });

  it('RN042: respeita a data final', async () => {
    const start = addDays(today(), -40);
    const { body } = await create({ frequency: 'weekly', startDate: start, endDate: addDays(start, 14) });

    expect(await occurrences(body.id)).toHaveLength(3);
    expect(body.status).toBe('ended');
  });

  it('RN043: pausar para de lançar sem apagar o histórico; retomar recomeça a partir de hoje', async () => {
    const { body } = await create();
    const before = (await occurrences(body.id)).length;

    const paused = await me.patch(`/api/recurrences/${body.id}/pause`);
    expect(paused.body.status).toBe('paused');
    expect(await occurrences(body.id)).toHaveLength(before);

    const resumed = await me.patch(`/api/recurrences/${body.id}/resume`);
    expect(resumed.body.status).toBe('active');
    expect(resumed.body.nextOccurrence > today()).toBe(true);
    expect(await occurrences(body.id)).toHaveLength(before);
  });

  it('RN044: alterar vale só para as próximas, ou também para as pendentes já lançadas', async () => {
    const { body } = await create({ startDate: addDays(today(), 1) });

    await me.put(`/api/recurrences/${body.id}`, { amount: 1300 });
    expect((await occurrences(body.id)).map((t) => t.amount)).toEqual(['1200.00']);

    const res = await me.put(`/api/recurrences/${body.id}`, { amount: 1350, applyToPending: true });
    expect(res.body.updatedOccurrences).toBe(1);
    expect((await occurrences(body.id)).map((t) => t.amount)).toEqual(['1350.00']);
  });

  it('só aceita categoria de despesa e é isolada por usuário', async () => {
    const salario = await defaultCategory('Salário', 'income');
    expect((await create({ categoryId: salario.id })).status).toBe(422);

    const { body } = await create();
    const other = await signUp();
    expect((await other.get(`/api/recurrences/${body.id}`)).status).toBe(404);
  });

  it('encerrar mantém os lançamentos já feitos', async () => {
    const { body } = await create();
    const before = (await occurrences(body.id)).length;
    const res = await me.del(`/api/recurrences/${body.id}`);

    expect(res.body.status).toBe('ended');
    expect(await occurrences(body.id)).toHaveLength(before);
  });
});
