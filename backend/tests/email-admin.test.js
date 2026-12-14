const { sequelize, User, Category } = require('../src/database');
const { api, cleanDatabase, signUp } = require('./helpers');
const { outbox } = require('../src/modules/email/email.service');
const reminders = require('../src/modules/reminders/reminders.service');
const { today, addDays } = require('../src/utils/dates');

const tokenFrom = (message, path) => new URL(message.text.match(/https?:\/\/\S+/)[0]).pathname === path && new URL(message.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
const lastEmail = () => outbox[outbox.length - 1];

beforeEach(async () => {
  await cleanDatabase();
  outbox.length = 0;
});

afterAll(async () => {
  delete process.env.EMAIL_VERIFICATION;
  await cleanDatabase();
  await sequelize.close();
});

describe('Confirmação de cadastro por e-mail', () => {
  beforeEach(() => {
    process.env.EMAIL_VERIFICATION = 'required';
  });
  afterEach(() => {
    delete process.env.EMAIL_VERIFICATION;
  });

  const data = { name: 'Ana Souza', email: 'ana@exemplo.com', password: 'senhaforte123' };

  it('o cadastro fica pendente e não entra até confirmar', async () => {
    const res = await api.post('/api/auth/register').send(data);
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ verificationRequired: true, email: 'ana@exemplo.com' });
    expect(res.body.token).toBeUndefined();

    expect(lastEmail()).toMatchObject({ to: { email: 'ana@exemplo.com' }, subject: 'Confirme seu cadastro no MyFinance' });

    const login = await api.post('/api/auth/login').send({ email: data.email, password: data.password });
    expect(login.status).toBe(403);
    expect(login.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('o link confirma, já entra, e só vale uma vez', async () => {
    await api.post('/api/auth/register').send(data);
    const token = tokenFrom(lastEmail(), '/confirmar-email');

    const res = await api.post('/api/auth/verify-email').send({ token });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).toMatchObject({ status: 'active', emailVerified: true });

    expect((await api.post('/api/auth/verify-email').send({ token })).status).toBe(400);
    expect((await api.post('/api/auth/login').send({ email: data.email, password: data.password })).status).toBe(200);
  });

  it('o banco guarda só o hash do token', async () => {
    await api.post('/api/auth/register').send(data);
    const token = tokenFrom(lastEmail(), '/confirmar-email');
    const [rows] = await sequelize.query('SELECT token_hash FROM email_verifications');
    expect(rows[0].token_hash).not.toBe(token);
    expect(rows[0].token_hash).toHaveLength(64);
  });

  it('reenviar invalida o link anterior e não revela quem tem conta', async () => {
    await api.post('/api/auth/register').send(data);
    const first = tokenFrom(lastEmail(), '/confirmar-email');

    const res = await api.post('/api/auth/resend-verification').send({ email: data.email });
    expect(res.status).toBe(200);
    const second = tokenFrom(lastEmail(), '/confirmar-email');
    expect(second).not.toBe(first);
    expect((await api.post('/api/auth/verify-email').send({ token: first })).status).toBe(400);

    const unknown = await api.post('/api/auth/resend-verification').send({ email: 'ninguem@exemplo.com' });
    expect(unknown.body.message).toBe(res.body.message);
  });

  it('cadastrar de novo um e-mail pendente reenvia o link', async () => {
    await api.post('/api/auth/register').send(data);
    const again = await api.post('/api/auth/register').send(data);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('EMAIL_PENDING');
    expect(outbox).toHaveLength(2);
  });
});

describe('Recuperação de senha', () => {
  it('manda o link, troca a senha e o link não vale de novo', async () => {
    const me = await signUp({ email: 'bruno@exemplo.com' });
    expect(me.token).toBeDefined();

    const res = await api.post('/api/auth/forgot-password').send({ email: 'bruno@exemplo.com' });
    expect(res.status).toBe(200);
    const token = tokenFrom(lastEmail(), '/redefinir-senha');

    const reset = await api.post('/api/auth/reset-password').send({ token, password: 'outrasenha456' });
    expect(reset.status).toBe(200);
    expect(reset.body.token).toBeDefined();

    expect((await api.post('/api/auth/login').send({ email: 'bruno@exemplo.com', password: 'senhaforte123' })).status).toBe(401);
    expect((await api.post('/api/auth/login').send({ email: 'bruno@exemplo.com', password: 'outrasenha456' })).status).toBe(200);
    expect((await api.post('/api/auth/reset-password').send({ token, password: 'terceira789' })).status).toBe(400);
  });

  it('RN002 na senha nova e mesma resposta para e-mail desconhecido', async () => {
    await signUp({ email: 'carla@exemplo.com' });
    const known = await api.post('/api/auth/forgot-password').send({ email: 'carla@exemplo.com' });
    const unknown = await api.post('/api/auth/forgot-password').send({ email: 'xyz@exemplo.com' });
    expect(unknown.body.message).toBe(known.body.message);
    expect(outbox).toHaveLength(1);

    const token = tokenFrom(lastEmail(), '/redefinir-senha');
    expect((await api.post('/api/auth/reset-password').send({ token, password: 'curta' })).status).toBe(422);
  });
});

describe('Lembrete de vencimento', () => {
  it('avisa por e-mail o que vence até amanhã, uma vez por dia, e respeita a preferência', async () => {
    const me = await signUp({ email: 'dani@exemplo.com' });
    const { body: account } = await me.post('/api/accounts', { name: 'Conta', type: 'checking', initialBalance: 100 });
    const { body: categories } = await me.get('/api/categories?type=expense');
    const base = { type: 'expense', accountId: account.id, categoryId: (categories.items || categories)[0].id, competenceDate: today() };

    await me.post('/api/transactions', { ...base, description: 'Conta de luz', amount: 180, dueDate: addDays(today(), 1) });
    await me.post('/api/transactions', { ...base, description: 'Internet', amount: 99, dueDate: addDays(today(), 10) });

    await reminders.runOnce({ force: true });
    expect(outbox).toHaveLength(1);
    expect(lastEmail().subject).toMatch(/Conta de luz/);
    expect(lastEmail().text).not.toMatch(/Internet/);

    await reminders.runOnce({ force: true });
    expect(outbox).toHaveLength(1);

    await me.put('/api/users/profile', { notifyDueDates: false });
    await User.update({ lastReminderOn: null }, { where: {} });
    await reminders.runOnce({ force: true });
    expect(outbox).toHaveLength(1);
  });
});

describe('Painel administrativo', () => {
  // A categoria padrão criada aqui não pode sobrar para os outros testes
  afterEach(() => Category.destroy({ where: { name: 'Pets', isDefault: true } }));
  const makeAdmin = async () => {
    const admin = await signUp({ email: 'admin@exemplo.com' });
    await User.update({ role: 'admin' }, { where: { email: 'admin@exemplo.com' } });
    return admin;
  };

  it('só o administrador acessa', async () => {
    const user = await signUp();
    expect((await user.get('/api/admin/stats')).status).toBe(403);
    expect((await api.get('/api/admin/stats')).status).toBe(401);
  });

  it('mostra indicadores e usuários, sem dados financeiros', async () => {
    const admin = await makeAdmin();
    const user = await signUp({ name: 'Eduardo Lima' });
    await user.post('/api/accounts', { name: 'Conta', type: 'checking', initialBalance: 999 });

    const { body: stats } = await admin.get('/api/admin/stats');
    expect(stats.users).toMatchObject({ total: 2, active: 2 });
    expect(stats.usage.accounts).toBe(1);
    expect(stats.signups).toHaveLength(6);

    const { body: users } = await admin.get('/api/admin/users?q=eduardo');
    expect(users.items).toHaveLength(1);
    expect(users.items[0]).toMatchObject({ name: 'Eduardo Lima', accountsCount: 1 });
    expect(JSON.stringify(users)).not.toMatch(/999|passwordHash/);
  });

  it('RN007: desativar bloqueia o login, e o admin não desativa a si mesmo', async () => {
    const admin = await makeAdmin();
    const user = await signUp({ email: 'fabi@exemplo.com' });

    const res = await admin.patch(`/api/admin/users/${user.user.id}/status`, { status: 'inactive' });
    expect(res.body.status).toBe('inactive');
    expect((await user.get('/api/accounts')).status).toBe(403);
    expect((await api.post('/api/auth/login').send({ email: 'fabi@exemplo.com', password: 'senhaforte123' })).status).toBe(403);

    expect((await admin.patch(`/api/admin/users/${admin.user.id}/status`, { status: 'inactive' })).status).toBe(409);
  });

  it('gerencia as categorias padrão', async () => {
    const admin = await makeAdmin();
    const created = await admin.post('/api/admin/categories', { name: 'Pets', type: 'expense', color: '#7A4E8A', icon: 'tag' });
    expect(created.status).toBe(201);

    const user = await signUp();
    const { body: categories } = await user.get('/api/categories?type=expense');
    expect((categories.items || categories).find((c) => c.name === 'Pets')).toMatchObject({ isDefault: true });

    expect((await admin.post('/api/admin/categories', { name: 'pets', type: 'expense' })).status).toBe(409);
    const off = await admin.put(`/api/admin/categories/${created.body.id}`, { status: 'inactive' });
    expect(off.body.status).toBe('inactive');
  });
});

describe('Busca rápida', () => {
  it('procura em tudo que é da pessoa, e só dela', async () => {
    const me = await signUp();
    const other = await signUp();
    await me.post('/api/accounts', { name: 'Caixinha viagem', type: 'savings', initialBalance: 0 });
    await other.post('/api/accounts', { name: 'Viagem do outro', type: 'savings', initialBalance: 0 });
    await me.post('/api/goals', { name: 'Viagem para Jeri', targetAmount: 3000 });

    const { body } = await me.get('/api/search?q=viagem');
    expect(body.accounts.map((a) => a.name)).toEqual(['Caixinha viagem']);
    expect(body.goals.map((g) => g.name)).toEqual(['Viagem para Jeri']);
    expect((await me.get('/api/search?q=v')).status).toBe(422);
  });
});
