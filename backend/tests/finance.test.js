const { sequelize } = require('../src/database');
const { cleanDatabase, signUp, defaultCategory } = require('./helpers');
const { today } = require('../src/utils/dates');

let me;
let moradia;
let salario;

const createAccount = (data = {}) =>
  me.post('/api/accounts', { name: 'Nubank', type: 'digital', initialBalance: '1000.00', ...data });

const createExpense = (accountId, data = {}) =>
  me.post('/api/transactions', {
    type: 'expense',
    description: 'Aluguel',
    amount: 350.1,
    accountId,
    categoryId: moradia.id,
    competenceDate: today(),
    ...data,
  });

const balanceOf = async (accountId) => (await me.get(`/api/accounts/${accountId}/balance`)).body.balance;

beforeAll(async () => {
  moradia = await defaultCategory('Moradia', 'expense');
  salario = await defaultCategory('Salário', 'income');
});

beforeEach(async () => {
  await cleanDatabase();
  me = await signUp();
});

afterAll(async () => {
  await cleanDatabase();
  await sequelize.close();
});

describe('Contas', () => {
  it('RN014 e RN015: nasce com o saldo inicial informado', async () => {
    const res = await createAccount();

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Nubank', initialBalance: 1000, balance: 1000, status: 'active' });
  });

  it('valida nome, tipo e saldo inicial', async () => {
    const res = await me.post('/api/accounts', { name: '', type: 'cofre', initialBalance: 'abc' });
    const fields = res.body.error.details.map((d) => d.field);

    expect(res.status).toBe(422);
    expect(fields).toEqual(expect.arrayContaining(['name', 'type', 'initialBalance']));
  });

  it('RN006: um usuário não vê nem altera a conta de outro', async () => {
    const { body: account } = await createAccount();
    const other = await signUp();

    expect((await other.get(`/api/accounts/${account.id}`)).status).toBe(404);
    expect((await other.put(`/api/accounts/${account.id}`, { name: 'Invadida' })).status).toBe(404);
    expect((await other.get('/api/accounts')).body.items).toHaveLength(0);
  });

  it('exclui de vez uma conta sem histórico', async () => {
    const { body: account } = await createAccount();
    const res = await me.del(`/api/accounts/${account.id}`);

    expect(res.body.action).toBe('deleted');
    expect((await me.get(`/api/accounts/${account.id}`)).status).toBe(404);
  });

  it('RN016: desativa, em vez de excluir, uma conta com lançamentos', async () => {
    const { body: account } = await createAccount();
    await createExpense(account.id);

    const res = await me.del(`/api/accounts/${account.id}`);
    const after = await me.get(`/api/accounts/${account.id}`);

    expect(res.body.action).toBe('deactivated');
    expect(after.body.status).toBe('inactive');
  });

  it('o saldo total soma só as contas ativas', async () => {
    await createAccount({ initialBalance: 1000 });
    const { body: old } = await createAccount({ name: 'Antiga', initialBalance: 500 });
    await me.put(`/api/accounts/${old.id}`, { status: 'inactive' });

    const res = await me.get('/api/accounts');
    expect(res.body.totalBalance).toBe(1000);
  });
});

describe('Categorias', () => {
  it('lista as categorias padrão junto com as do usuário', async () => {
    await me.post('/api/categories', { name: 'Pets', type: 'expense', color: '#7A4E8A', icon: 'dog' });
    const res = await me.get('/api/categories?type=expense');
    const names = res.body.items.map((c) => c.name);

    expect(names).toEqual(expect.arrayContaining(['Moradia', 'Alimentação', 'Pets']));
  });

  it('RN020: categoria padrão não pode ser alterada nem excluída', async () => {
    expect((await me.put(`/api/categories/${moradia.id}`, { name: 'Casa' })).status).toBe(403);
    expect((await me.del(`/api/categories/${moradia.id}`)).status).toBe(403);
  });

  it('não deixa criar categoria com nome repetido no mesmo tipo', async () => {
    const res = await me.post('/api/categories', { name: 'moradia', type: 'expense' });
    expect(res.status).toBe(409);
  });

  it('RN021 e RN022: categoria usada é desativada e não aceita novos lançamentos', async () => {
    const { body: account } = await createAccount();
    const { body: pets } = await me.post('/api/categories', { name: 'Pets', type: 'expense' });
    await createExpense(account.id, { categoryId: pets.id });

    const removed = await me.del(`/api/categories/${pets.id}`);
    const blocked = await createExpense(account.id, { categoryId: pets.id });

    expect(removed.body.action).toBe('deactivated');
    expect(blocked.status).toBe(422);
  });

  it('as categorias de um usuário não aparecem para outro', async () => {
    await me.post('/api/categories', { name: 'Pets', type: 'expense' });
    const other = await signUp();
    const names = (await other.get('/api/categories')).body.items.map((c) => c.name);

    expect(names).not.toContain('Pets');
  });
});

describe('Lançamentos', () => {
  let account;

  beforeEach(async () => {
    ({ body: account } = await createAccount());
  });

  it('RN024 e RN032: recusa valor zero ou negativo', async () => {
    expect((await createExpense(account.id, { amount: 0 })).status).toBe(422);
    expect((await createExpense(account.id, { amount: -5 })).status).toBe(422);
  });

  it('RN025 e RN033: a categoria precisa ser do mesmo tipo do lançamento', async () => {
    const res = await createExpense(account.id, { categoryId: salario.id });

    expect(res.status).toBe(422);
    expect(res.body.error.details[0].field).toBe('categoryId');
  });

  it('RN034: despesa pendente não reduz o saldo', async () => {
    await createExpense(account.id);
    expect(await balanceOf(account.id)).toBe(1000);
  });

  it('RN035 e RN036: pagar gera a saída e grava a data de pagamento', async () => {
    const { body: expense } = await createExpense(account.id);
    const res = await me.patch(`/api/transactions/${expense.id}/pay`, { paymentDate: today() });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'paid', paymentDate: today() });
    expect(await balanceOf(account.id)).toBe(649.9);
  });

  it('RN028 e RN029: receber soma no saldo da conta', async () => {
    const { body: income } = await me.post('/api/transactions', {
      type: 'income',
      description: 'Salário',
      amount: '4200,00',
      accountId: account.id,
      categoryId: salario.id,
      competenceDate: today(),
    });

    await me.patch(`/api/transactions/${income.id}/receive`);
    expect(await balanceOf(account.id)).toBe(5200);
  });

  it('não deixa pagar uma receita nem receber uma despesa', async () => {
    const { body: expense } = await createExpense(account.id);
    const res = await me.patch(`/api/transactions/${expense.id}/receive`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('WRONG_TYPE');
  });

  it('RN039: a mesma despesa não é contada duas vezes, nem com dois cliques ao mesmo tempo', async () => {
    const { body: expense } = await createExpense(account.id);

    const results = await Promise.all([
      me.patch(`/api/transactions/${expense.id}/pay`),
      me.patch(`/api/transactions/${expense.id}/pay`),
    ]);
    const statuses = results.map((r) => r.status).sort();

    expect(statuses).toEqual([200, 409]);
    expect(await balanceOf(account.id)).toBe(649.9);
  });

  it('RN038: cancelar uma despesa paga devolve o valor ao saldo', async () => {
    const { body: expense } = await createExpense(account.id);
    await me.patch(`/api/transactions/${expense.id}/pay`);

    const res = await me.patch(`/api/transactions/${expense.id}/cancel`);
    const history = await me.get(`/api/accounts/${account.id}/movements`);

    expect(res.body.status).toBe('canceled');
    expect(await balanceOf(account.id)).toBe(1000);
    expect(history.body.items.map((m) => m.type).sort()).toEqual(['in', 'out']);
  });

  it('lança uma despesa já paga, com a saída na mesma operação', async () => {
    const res = await createExpense(account.id, { settled: true, paymentDate: today() });

    expect(res.body.status).toBe('paid');
    expect(await balanceOf(account.id)).toBe(649.9);
  });

  it('RN036: lançamento já pago precisa da data de pagamento', async () => {
    const res = await createExpense(account.id, { settled: true });
    expect(res.status).toBe(422);
  });

  it('RN037: pendente com vencimento passado aparece como vencida', async () => {
    await createExpense(account.id, { description: 'Energia', dueDate: '2020-01-10' });
    await createExpense(account.id, { description: 'Internet', dueDate: '2999-01-10' });

    const res = await me.get('/api/transactions?status=overdue');

    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ description: 'Energia', status: 'pending', displayStatus: 'overdue' });
  });

  it('não deixa mudar o valor de um lançamento já pago', async () => {
    const { body: expense } = await createExpense(account.id);
    await me.patch(`/api/transactions/${expense.id}/pay`);

    const blocked = await me.put(`/api/transactions/${expense.id}`, { amount: 10 });
    const allowed = await me.put(`/api/transactions/${expense.id}`, { description: 'Aluguel de dezembro' });

    expect(blocked.status).toBe(409);
    expect(allowed.body.description).toBe('Aluguel de dezembro');
  });

  it('excluir: pendente some; efetivado é cancelado e estornado', async () => {
    const { body: pending } = await createExpense(account.id);
    const { body: paid } = await createExpense(account.id, { settled: true, paymentDate: today() });

    expect((await me.del(`/api/transactions/${pending.id}`)).body.action).toBe('deleted');
    expect((await me.del(`/api/transactions/${paid.id}`)).body.action).toBe('canceled');
    expect(await balanceOf(account.id)).toBe(1000);
  });

  it('filtra por tipo, conta, categoria, período e texto ao mesmo tempo', async () => {
    const { body: other } = await createAccount({ name: 'Itaú' });
    await createExpense(account.id, { description: 'Aluguel dezembro', competenceDate: '2026-12-05' });
    await createExpense(account.id, { description: 'Aluguel novembro', competenceDate: '2026-11-05' });
    await createExpense(other.id, { description: 'Aluguel Itaú', competenceDate: '2026-12-05' });

    const res = await me.get(
      `/api/transactions?type=expense&accountId=${account.id}&categoryId=${moradia.id}&from=2026-12-01&to=2026-12-31&q=aluguel`,
    );

    expect(res.body.items.map((t) => t.description)).toEqual(['Aluguel dezembro']);
  });

  it('RN077: o resumo separa realizado de previsto', async () => {
    await createExpense(account.id, { amount: 100 });
    await createExpense(account.id, { amount: 40, settled: true, paymentDate: today() });

    const { body } = await me.get('/api/transactions');
    expect(body.summary.expense).toEqual({ realized: 40, pending: 100 });
  });

  it('RN006: não deixa usar a conta de outra pessoa', async () => {
    const other = await signUp();
    const res = await other.post('/api/transactions', {
      type: 'expense',
      description: 'Teste',
      amount: 10,
      accountId: account.id,
      categoryId: moradia.id,
      competenceDate: today(),
    });

    expect(res.status).toBe(422);
  });
});

describe('Perfil', () => {
  it('atualiza o nome e troca a senha conferindo a atual', async () => {
    const updated = await me.put('/api/users/profile', { name: 'Miguel Henriques' });
    const wrong = await me.put('/api/users/password', { currentPassword: 'errada', newPassword: 'novasenha123' });
    const ok = await me.put('/api/users/password', { currentPassword: 'senhaforte123', newPassword: 'novasenha123' });

    expect(updated.body.user.name).toBe('Miguel Henriques');
    expect(wrong.status).toBe(422);
    expect(ok.status).toBe(200);
  });
});
