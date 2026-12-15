const { sequelize, User, Category, Account, Transaction, FinancialMovement } = require('../src/database');
const { api, cleanDatabase, signUp } = require('./helpers');
const { outbox } = require('../src/modules/email/email.service');
const { today, addDays, parts } = require('../src/utils/dates');

const lastEmail = () => outbox[outbox.length - 1];
const linkToken = (message) => new URL(message.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');

beforeEach(async () => {
  await cleanDatabase();
  outbox.length = 0;
});

afterAll(async () => {
  delete process.env.EMAIL_VERIFICATION;
  await cleanDatabase();
  await sequelize.close();
});

/** Usuário com um pouco de tudo: conta, lançamentos, cartão com compra, meta e orçamento. */
const userWithData = async () => {
  const me = await signUp({ password: 'senhaforte123' });
  const { body: account } = await me.post('/api/accounts', { name: 'Nubank', type: 'checking', initialBalance: 1000 });
  const food = await Category.findOne({ where: { isDefault: true, type: 'expense', name: 'Alimentação' } });
  await me.post('/api/transactions', {
    type: 'expense',
    description: 'Mercado',
    amount: 200,
    accountId: account.id,
    categoryId: food.id,
    competenceDate: today(),
    settled: true,
    paymentDate: today(),
  });
  const { body: card } = await me.post('/api/credit-cards', {
    name: 'Roxinho',
    institution: 'Nubank',
    creditLimit: 2000,
    closingDay: 10,
    dueDay: 20,
    accountId: account.id,
  });
  await me.post('/api/purchases', {
    creditCardId: card.id,
    categoryId: food.id,
    description: 'Jantar',
    totalAmount: 300,
    purchaseDate: today(),
    installmentsCount: 3,
  });
  const { body: goal } = await me.post('/api/goals', { name: 'Viagem', targetAmount: 3000 });
  await me.post(`/api/goals/${goal.id}/contributions`, { type: 'deposit', amount: 500 });
  const { month, year } = parts(today());
  await me.post('/api/budgets', { month, year, items: [{ categoryId: food.id, limitAmount: 220 }] });
  return { me, account, food };
};

describe('Troca de e-mail', () => {
  it('sem envio de e-mail configurado, troca na hora e o login passa a ser o novo', async () => {
    const me = await signUp({ email: 'velho@exemplo.com', password: 'senhaforte123' });
    const res = await me.put('/api/users/email', { email: 'Novo@Exemplo.com', password: 'senhaforte123' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ pending: false, email: 'novo@exemplo.com' });

    expect((await api.post('/api/auth/login').send({ email: 'novo@exemplo.com', password: 'senhaforte123' })).status).toBe(200);
    expect((await api.post('/api/auth/login').send({ email: 'velho@exemplo.com', password: 'senhaforte123' })).status).toBe(401);
  });

  it('com envio ligado, só troca depois de confirmar o link mandado para o e-mail novo', async () => {
    const me = await signUp({ email: 'velho@exemplo.com', password: 'senhaforte123' });
    process.env.EMAIL_VERIFICATION = 'required';
    try {
      const res = await me.put('/api/users/email', { email: 'novo@exemplo.com', password: 'senhaforte123' });
      expect(res.status).toBe(202);
      expect(res.body).toMatchObject({ pending: true, email: 'novo@exemplo.com' });
      expect(lastEmail()).toMatchObject({ to: { email: 'novo@exemplo.com' }, subject: 'Confirme seu novo e-mail no MyFinance' });

      // Até confirmar, o login continua com o e-mail antigo
      expect((await me.get('/api/users/profile')).body.user.email).toBe('velho@exemplo.com');

      const confirm = await api.post('/api/auth/verify-email').send({ token: linkToken(lastEmail()) });
      expect(confirm.status).toBe(200);
      expect(confirm.body.user.email).toBe('novo@exemplo.com');
    } finally {
      delete process.env.EMAIL_VERIFICATION;
    }
  });

  it('pede a senha certa e não aceita e-mail de outra conta (RN001)', async () => {
    await signUp({ email: 'ocupado@exemplo.com' });
    const me = await signUp({ password: 'senhaforte123' });

    const wrong = await me.put('/api/users/email', { email: 'livre@exemplo.com', password: 'errada123' });
    expect(wrong.status).toBe(422);
    expect(wrong.body.error.details[0].field).toBe('password');

    const taken = await me.put('/api/users/email', { email: 'ocupado@exemplo.com', password: 'senhaforte123' });
    expect(taken.status).toBe(409);
    expect(taken.body.error.code).toBe('EMAIL_IN_USE');
  });
});

describe('LGPD: exportar e excluir a conta', () => {
  it('exporta os dados do usuário, e só os dele', async () => {
    const { me } = await userWithData();
    await userWithData();

    const res = await me.get('/api/users/export');
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="meus-dados-myfinance-/);
    expect(res.body.user.email).toBe(me.user.email);
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.accounts).toHaveLength(1);
    expect(res.body.purchases).toHaveLength(1);
    expect(res.body.installments).toHaveLength(3);
    expect(res.body.goalContributions).toHaveLength(1);
    expect(res.body.budgetCategories).toHaveLength(1);
    expect(res.body.transactions.every((t) => t.user_id === me.user.id)).toBe(true);
  });

  it('exclui a conta e tudo dela, sem tocar nos dados de outra pessoa', async () => {
    const { me } = await userWithData();
    const other = await userWithData();

    expect((await me.del('/api/users/account').send({ password: 'errada123' })).status).toBe(422);

    const res = await me.del('/api/users/account').send({ password: 'senhaforte123' });
    expect(res.status).toBe(200);

    expect(await User.findByPk(me.user.id)).toBeNull();
    expect(await Account.count({ where: { userId: me.user.id } })).toBe(0);
    expect(await Transaction.count({ where: { userId: me.user.id } })).toBe(0);
    expect(await FinancialMovement.count({ where: { userId: me.user.id } })).toBe(0);
    expect((await me.get('/api/users/profile')).status).toBe(401);

    // A outra pessoa continua com tudo
    expect((await other.me.get('/api/accounts')).body.items).toHaveLength(1);
    expect(await Category.count({ where: { isDefault: true } })).toBeGreaterThan(0);
  });

  it('o administrador não se exclui pelo perfil', async () => {
    const admin = await signUp({ password: 'senhaforte123' });
    await User.update({ role: 'admin' }, { where: { id: admin.user.id } });
    const res = await admin.del('/api/users/account').send({ password: 'senhaforte123' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ADMIN_ACCOUNT');
  });
});

describe('Avisos e primeiros passos', () => {
  it('avisa contas vencidas ou para amanhã, orçamento perto do limite e meta concluída', async () => {
    const { me, account, food } = await userWithData();
    const base = { type: 'expense', accountId: account.id, categoryId: food.id, competenceDate: today() };
    await me.post('/api/transactions', { ...base, description: 'Luz', amount: 150, dueDate: addDays(today(), -2) });
    await me.post('/api/transactions', { ...base, description: 'Internet', amount: 99, dueDate: addDays(today(), 1) });
    await me.post('/api/transactions', { ...base, description: 'Aluguel', amount: 1200, dueDate: addDays(today(), 15) });
    const { body: goal } = await me.post('/api/goals', { name: 'Fone', targetAmount: 100 });
    await me.post(`/api/goals/${goal.id}/contributions`, { type: 'deposit', amount: 100 });

    const { body } = await me.get('/api/notifications');
    const titles = body.items.map((i) => i.title);
    expect(titles).toContain('Luz venceu');
    expect(titles).toContain('Internet vence amanhã');
    expect(titles.some((t) => t.includes('Aluguel'))).toBe(false);
    expect(titles).toContain('Alimentação chegou a 90% do orçamento');
    expect(titles).toContain('Meta "Fone" concluída');
    // O mais urgente vem primeiro
    expect(body.items[0].tone).toBe('danger');
  });

  it('os avisos são só do usuário logado', async () => {
    const { me, account, food } = await userWithData();
    const other = await signUp();
    await me.post('/api/transactions', {
      type: 'expense', accountId: account.id, categoryId: food.id, competenceDate: today(), description: 'Luz', amount: 150, dueDate: addDays(today(), -2),
    });
    expect((await other.get('/api/notifications')).body.items).toEqual([]);
  });

  it('primeiros passos acompanham o que a pessoa já fez', async () => {
    const me = await signUp();
    expect((await me.get('/api/dashboard/onboarding')).body).toMatchObject({ done: 0, total: 5 });
    await me.post('/api/accounts', { name: 'Conta', type: 'checking', initialBalance: 0 });
    const { body } = await me.get('/api/dashboard/onboarding');
    expect(body.steps).toEqual({ account: true, transaction: false, settled: false, budget: false, goal: false });
    expect(body.done).toBe(1);
  });
});
