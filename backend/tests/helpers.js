const request = require('supertest');
const app = require('../src/app');
const {
  User,
  Account,
  Category,
  Transaction,
  FinancialMovement,
  Transfer,
  FinancialGoal,
  Budget,
  CreditCard,
  Invoice,
  Purchase,
  Installment,
  RecurringExpense,
} = require('../src/database');

const api = request(app);

// Apaga os dados de teste sem mexer nas categorias padrão do seeder
const cleanDatabase = async () => {
  await FinancialMovement.destroy({ where: {} });
  await Transfer.destroy({ where: {} });
  await FinancialGoal.destroy({ where: {} });
  await Budget.destroy({ where: {} });
  await Installment.destroy({ where: {} });
  await Purchase.destroy({ where: {} });
  await Invoice.destroy({ where: {} });
  await Transaction.destroy({ where: {} });
  await CreditCard.destroy({ where: {} });
  await RecurringExpense.destroy({ where: {} });
  await Account.destroy({ where: {} });
  await Category.destroy({ where: { isDefault: false } });
  await User.destroy({ where: {} });
};

let counter = 0;

/** Cria um usuário pela API e devolve um "agente" com o token já configurado. */
const signUp = async (data = {}) => {
  counter += 1;
  const res = await api.post('/api/auth/register').send({
    name: `Pessoa ${counter}`,
    email: `pessoa${counter}@exemplo.com`,
    password: 'senhaforte123',
    ...data,
  });
  const auth = { Authorization: `Bearer ${res.body.token}` };

  return {
    user: res.body.user,
    token: res.body.token,
    get: (url) => api.get(url).set(auth),
    post: (url, body) => api.post(url).set(auth).send(body),
    put: (url, body) => api.put(url).set(auth).send(body),
    patch: (url, body = {}) => api.patch(url).set(auth).send(body),
    del: (url) => api.delete(url).set(auth),
  };
};

const defaultCategory = (name, type) => Category.findOne({ where: { name, type, isDefault: true } });

module.exports = { api, cleanDatabase, signUp, defaultCategory };
