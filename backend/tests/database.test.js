const request = require('supertest');
const app = require('../src/app');
const { sequelize, User, Account, Category, Transaction, FinancialMovement } = require('../src/database');

const today = () => new Date().toISOString().slice(0, 10);

// Apaga os dados de teste sem mexer nas categorias padrão do seeder
const cleanDatabase = async () => {
  await FinancialMovement.destroy({ where: {} });
  await Transaction.destroy({ where: {} });
  await Account.destroy({ where: {} });
  await Category.destroy({ where: { isDefault: false } });
  await User.destroy({ where: {} });
};

const createUser = (data = {}) =>
  User.create({ name: 'Miguel Coelho', email: 'miguel@exemplo.com', passwordHash: 'hash-de-exemplo', ...data });

const createScenario = async () => {
  const user = await createUser();
  const account = await Account.create({ userId: user.id, name: 'Nubank', type: 'digital', initialBalance: 1000 });
  const category = await Category.findOne({ where: { isDefault: true, type: 'expense', name: 'Moradia' } });
  return { user, account, category };
};

const expenseData = ({ user, account, category }, data = {}) => ({
  userId: user.id,
  accountId: account.id,
  categoryId: category.id,
  type: 'expense',
  description: 'Aluguel',
  amount: 1350,
  competenceDate: today(),
  ...data,
});

beforeEach(cleanDatabase);

afterAll(async () => {
  await cleanDatabase();
  await sequelize.close();
});

describe('API', () => {
  it('responde no /health e confirma a conexão com o banco', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'ok' });
  });

  it('devolve 404 em JSON para rota inexistente', async () => {
    const res = await request(app).get('/api/nao-existe');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});

describe('Seeders', () => {
  it('cria as 11 categorias padrão de despesa e as 6 de receita', async () => {
    const expense = await Category.count({ where: { isDefault: true, type: 'expense' } });
    const income = await Category.count({ where: { isDefault: true, type: 'income' } });

    expect(expense).toBe(11);
    expect(income).toBe(6);
  });
});

describe('Integridade do banco', () => {
  it('RN001: não aceita dois usuários com o mesmo e-mail, nem com letras maiúsculas', async () => {
    await createUser();
    await expect(createUser({ email: ' MIGUEL@Exemplo.com' })).rejects.toThrow();
  });

  it('RN013: uma conta precisa pertencer a um usuário', async () => {
    await expect(Account.create({ name: 'Sem dono', type: 'cash' })).rejects.toThrow();
  });

  it('RN024 e RN032: não aceita lançamento com valor zero ou negativo', async () => {
    const scenario = await createScenario();

    await expect(Transaction.create(expenseData(scenario, { amount: 0 }))).rejects.toThrow();
    await expect(Transaction.create(expenseData(scenario, { amount: -10 }))).rejects.toThrow();
  });

  it('RN036: despesa paga precisa ter data de pagamento', async () => {
    const scenario = await createScenario();

    await expect(Transaction.create(expenseData(scenario, { status: 'paid' }))).rejects.toThrow();
    await expect(Transaction.create(expenseData(scenario, { status: 'paid', paymentDate: today() }))).resolves.toBeDefined();
  });

  it('não deixa uma despesa ficar com o status "recebida"', async () => {
    const scenario = await createScenario();

    await expect(
      Transaction.create(expenseData(scenario, { status: 'received', paymentDate: today() })),
    ).rejects.toThrow();
  });

  it('RN039: um lançamento não gera duas saídas', async () => {
    const scenario = await createScenario();
    const expense = await Transaction.create(expenseData(scenario, { status: 'paid', paymentDate: today() }));
    const movement = {
      userId: scenario.user.id,
      accountId: scenario.account.id,
      transactionId: expense.id,
      type: 'out',
      amount: 1350,
      movementDate: today(),
    };

    await FinancialMovement.create(movement);
    await expect(FinancialMovement.create(movement)).rejects.toThrow();
  });

  it('RN016 e RN021: conta e categoria com lançamentos não podem ser apagadas', async () => {
    const scenario = await createScenario();
    await Transaction.create(expenseData(scenario));

    await expect(scenario.account.destroy()).rejects.toThrow();
    await expect(scenario.category.destroy()).rejects.toThrow();
  });
});
