const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const { sequelize, User } = require('../src/database');

const api = request(app);

const validUser = {
  name: 'Miguel Coelho',
  email: 'miguel@exemplo.com',
  password: 'senhaforte123',
};

const register = (data = {}) => api.post('/api/auth/register').send({ ...validUser, ...data });
const login = (data = {}) =>
  api.post('/api/auth/login').send({ email: validUser.email, password: validUser.password, ...data });

beforeEach(async () => {
  await sequelize.query('TRUNCATE TABLE financial_movements, transactions, accounts, users RESTART IDENTITY CASCADE;');
});

afterAll(async () => {
  await sequelize.close();
});

describe('POST /api/auth/register', () => {
  it('cria a conta e devolve token e usuário sem a senha', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: validUser.name, email: validUser.email, role: 'user', status: 'active' });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('RN001: recusa e-mail já cadastrado, mesmo com letras maiúsculas', async () => {
    await register();
    const res = await register({ email: 'MIGUEL@Exemplo.com ' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_IN_USE');
  });

  it('RN002: recusa senha com menos de 8 caracteres', async () => {
    const res = await register({ password: '1234567' });

    expect(res.status).toBe(422);
    expect(res.body.error.details[0].field).toBe('password');
  });

  it('RN003: guarda apenas o hash da senha', async () => {
    await register();
    const user = await User.scope('withPassword').findOne({ where: { email: validUser.email } });

    expect(user.passwordHash).not.toBe(validUser.password);
    expect(await bcrypt.compare(validUser.password, user.passwordHash)).toBe(true);
  });

  it('não deixa o cliente escolher o próprio perfil', async () => {
    const res = await register({ role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
  });

  it('valida e-mail e nome', async () => {
    const res = await register({ email: 'nao-e-email', name: 'M' });
    const fields = res.body.error.details.map((d) => d.field);

    expect(res.status).toBe(422);
    expect(fields).toEqual(expect.arrayContaining(['email', 'name']));
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => register());

  it('entra com e-mail e senha corretos', async () => {
    const res = await login();

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe(validUser.email);
  });

  it('usa a mesma mensagem para senha errada e e-mail inexistente', async () => {
    const wrongPassword = await login({ password: 'senhaerrada' });
    const unknownEmail = await login({ email: 'ninguem@exemplo.com' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('RN007: bloqueia o login de usuário desativado', async () => {
    await User.update({ status: 'inactive' }, { where: { email: validUser.email } });
    const res = await login();

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
  });
});

describe('GET /api/auth/me', () => {
  it('RN005: exige autenticação', async () => {
    const res = await api.get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('RN004: recusa token inválido', async () => {
    const res = await api.get('/api/auth/me').set('Authorization', 'Bearer token.falso.aqui');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('RN006: devolve apenas o próprio usuário do token', async () => {
    const a = await register();
    await register({ email: 'outra@exemplo.com', name: 'Outra Pessoa' });

    const res = await api.get('/api/auth/me').set('Authorization', `Bearer ${a.body.token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(validUser.email);
  });

  it('RN007: um token antigo deixa de valer quando a conta é desativada', async () => {
    const { body } = await register();
    await User.update({ status: 'inactive' }, { where: { email: validUser.email } });

    const res = await api.get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(403);
  });
});

describe('API', () => {
  it('responde no /health', async () => {
    const res = await api.get('/api/health');
    expect(res.status).toBe(200);
  });

  it('devolve 404 em JSON para rota inexistente', async () => {
    const res = await api.get('/api/nao-existe');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
