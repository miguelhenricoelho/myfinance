const { sequelize } = require('../src/database');
const { cleanDatabase, signUp, defaultCategory } = require('./helpers');
const { splitInstallments, referenceFor } = require('../src/modules/credit-cards/credit-cards.service');

let me;
let account;
let card;
let compras;

const balanceOf = async (id) => (await me.get(`/api/accounts/${id}/balance`)).body.balance;
const buy = (data = {}) =>
  me.post('/api/purchases', {
    creditCardId: card.id,
    categoryId: compras.id,
    description: 'Fone de ouvido',
    totalAmount: 300,
    purchaseDate: '2026-03-05',
    installmentsCount: 1,
    ...data,
  });

beforeEach(async () => {
  await cleanDatabase();
  me = await signUp();
  compras = await defaultCategory('Compras', 'expense');
  ({ body: account } = await me.post('/api/accounts', { name: 'Itaú', type: 'checking', initialBalance: 5000 }));
  ({ body: card } = await me.post('/api/credit-cards', {
    name: 'Nubank Roxinho',
    institution: 'Nubank',
    creditLimit: 2000,
    closingDay: 10,
    dueDay: 20,
    accountId: account.id,
  }));
});

afterAll(async () => {
  await cleanDatabase();
  await sequelize.close();
});

describe('Cartões', () => {
  it('cadastra com limite total e disponível', async () => {
    expect(card).toMatchObject({ creditLimit: 2000, usedLimit: 0, availableLimit: 2000, closingDay: 10, dueDay: 20 });
  });

  it('RN045 e RN046: limite positivo e dias válidos', async () => {
    const base = { name: 'Teste', creditLimit: 1000, closingDay: 5, dueDay: 12, accountId: account.id };
    expect((await me.post('/api/credit-cards', { ...base, creditLimit: 0 })).status).toBe(422);
    expect((await me.post('/api/credit-cards', { ...base, closingDay: 32 })).status).toBe(422);
    expect((await me.post('/api/credit-cards', { ...base, dueDay: 0 })).status).toBe(422);
    expect((await me.post('/api/credit-cards', { ...base, dueDay: 5 })).status).toBe(422);
  });

  it('RN006: cartão de outra pessoa responde 404', async () => {
    const other = await signUp();
    expect((await other.get(`/api/credit-cards/${card.id}`)).status).toBe(404);
    expect((await other.get(`/api/credit-cards/${card.id}/invoices`)).status).toBe(404);
  });
});

describe('Faturas por data de fechamento', () => {
  it('RN047 e RN048: até o fechamento entra na fatura do mês; depois, na seguinte', () => {
    const c = { closingDay: 10 };
    expect(referenceFor(c, '2026-03-10')).toEqual({ year: 2026, month: 3 });
    expect(referenceFor(c, '2026-03-11')).toEqual({ year: 2026, month: 4 });
    expect(referenceFor(c, '2026-12-25')).toEqual({ year: 2027, month: 1 });
    // Fechamento no dia 31 em fevereiro vira o último dia do mês
    expect(referenceFor({ closingDay: 31 }, '2026-02-28')).toEqual({ year: 2026, month: 2 });
  });

  it('cria as faturas com fechamento e vencimento certos', async () => {
    await buy({ purchaseDate: '2026-03-05' });
    await buy({ purchaseDate: '2026-03-15', description: 'Livro' });

    const { body: invoices } = await me.get(`/api/credit-cards/${card.id}/invoices`);
    expect(invoices.map((i) => [i.referenceMonth, i.closingDate, i.dueDate, i.total])).toEqual([
      [4, '2026-04-10', '2026-04-20', 300],
      [3, '2026-03-10', '2026-03-20', 300],
    ]);
  });
});

describe('Compras parceladas', () => {
  it('RN054: a soma das parcelas bate com o total, centavos nas primeiras', async () => {
    expect(splitInstallments(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(splitInstallments(120000, 6)).toEqual(Array(6).fill(20000));

    const { body: purchase } = await buy({ totalAmount: 100, installmentsCount: 3 });
    const { body: installments } = await me.get(`/api/purchases/${purchase.id}/installments`);

    expect(installments.map((i) => i.amount)).toEqual([33.34, 33.33, 33.33]);
    // RN055: uma parcela em cada fatura, mês a mês
    expect(installments.map((i) => i.invoice.referenceMonth)).toEqual([3, 4, 5]);
  });

  it('RN049: a compra compromete o limite e não pode passar do disponível', async () => {
    await buy({ totalAmount: 1200, installmentsCount: 6 });
    const { body } = await me.get(`/api/credit-cards/${card.id}`);
    expect(body).toMatchObject({ usedLimit: 1200, availableLimit: 800 });

    const res = await buy({ totalAmount: 900 });
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/Limite insuficiente/);
  });

  it('RN052 e RN053: valor positivo e parcelas inteiras', async () => {
    expect((await buy({ totalAmount: 0 })).status).toBe(422);
    expect((await buy({ installmentsCount: 0 })).status).toBe(422);
    expect((await buy({ installmentsCount: 2.5 })).status).toBe(422);
  });

  it('cada parcela vira uma despesa pendente, que não pode ser paga sozinha', async () => {
    await buy({ totalAmount: 200, installmentsCount: 2 });
    const { body } = await me.get(`/api/transactions?creditCardId=${card.id}&from=2026-01-01&to=2026-12-31`);

    expect(body.items).toHaveLength(2);
    expect(body.items[0]).toMatchObject({ status: 'pending', creditCard: { name: 'Nubank Roxinho' } });

    const res = await me.patch(`/api/transactions/${body.items[0].id}/pay`, { paymentDate: '2026-03-20' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CARD_INSTALLMENT');
    // Pendente não mexe no saldo
    expect(await balanceOf(account.id)).toBe(5000);
  });
});

describe('Pagamento da fatura', () => {
  it('RN050 e RN051: uma única saída na conta, e a compra conta uma vez como despesa', async () => {
    await buy({ totalAmount: 300 });
    await buy({ totalAmount: 50, description: 'Cinema', purchaseDate: '2026-03-07' });
    const [invoice] = (await me.get(`/api/credit-cards/${card.id}/invoices`)).body;

    const res = await me.patch(`/api/invoices/${invoice.id}/pay`, { paymentDate: '2026-03-20' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'paid', total: 350 });
    expect(res.body.items.every((i) => i.status === 'paid')).toBe(true);

    // O saldo cai só uma vez, pelo valor da fatura
    expect(await balanceOf(account.id)).toBe(4650);
    const { body } = await me.get(`/api/accounts/${account.id}/movements`);
    const history = body.items;
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ type: 'out', amount: 350 });

    // No relatório, as compras entram uma vez cada, como despesas pagas
    const { body: report } = await me.get('/api/reports/expenses?from=2026-03-01&to=2026-03-31');
    expect(report.totals.realized).toBe(350);

    // O limite volta depois de pagar
    expect((await me.get(`/api/credit-cards/${card.id}`)).body.availableLimit).toBe(2000);
  });

  it('RN039: a mesma fatura não pode ser paga duas vezes', async () => {
    await buy();
    const [invoice] = (await me.get(`/api/credit-cards/${card.id}/invoices`)).body;
    await me.patch(`/api/invoices/${invoice.id}/pay`, {});

    const again = await me.patch(`/api/invoices/${invoice.id}/pay`, {});
    expect(again.status).toBe(409);
    expect(await balanceOf(account.id)).toBe(4700);
  });

  it('compras em fatura já paga são recusadas', async () => {
    await buy();
    const [invoice] = (await me.get(`/api/credit-cards/${card.id}/invoices`)).body;
    await me.patch(`/api/invoices/${invoice.id}/pay`, {});

    const res = await buy({ purchaseDate: '2026-03-08' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVOICE_PAID');
  });
});

describe('Cancelamento de compra', () => {
  it('RN057: cancela as parcelas não pagas e devolve o limite, mantendo as já pagas', async () => {
    const { body: purchase } = await buy({ totalAmount: 600, installmentsCount: 3 });
    const [march] = (await me.get(`/api/credit-cards/${card.id}/invoices`)).body.slice(-1);
    await me.patch(`/api/invoices/${march.id}/pay`, { paymentDate: '2026-03-20' });

    const res = await me.del(`/api/purchases/${purchase.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'canceled', canceledInstallments: 2 });

    const { body: installments } = await me.get(`/api/purchases/${purchase.id}/installments`);
    expect(installments.map((i) => i.status)).toEqual(['paid', 'canceled', 'canceled']);
    expect((await me.get(`/api/credit-cards/${card.id}`)).body.availableLimit).toBe(2000);
    // A parcela paga continua no saldo
    expect(await balanceOf(account.id)).toBe(4800);

    expect((await me.del(`/api/purchases/${purchase.id}`)).status).toBe(409);
  });

  it('cartão com compras é desativado em vez de excluído', async () => {
    await buy();
    const res = await me.del(`/api/credit-cards/${card.id}`);
    expect(res.body.action).toBe('deactivated');
    expect((await buy()).status).toBe(422);
  });
});
