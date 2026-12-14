'use strict';

const ref = (Sequelize, model, { nullable = false, onDelete = 'RESTRICT' } = {}) => ({
  type: Sequelize.UUID,
  allowNull: nullable,
  references: { model, key: 'id' },
  onUpdate: 'CASCADE',
  onDelete,
});

const pk = (Sequelize) => ({
  type: Sequelize.UUID,
  primaryKey: true,
  defaultValue: Sequelize.literal('gen_random_uuid()'),
});

const timestamps = (Sequelize) => ({
  created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
  updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
});

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const q = (sql) => queryInterface.sequelize.query(sql);

    await queryInterface.createTable('credit_cards', {
      id: pk(Sequelize),
      user_id: ref(Sequelize, 'users', { onDelete: 'CASCADE' }),
      // Conta de onde sai o pagamento da fatura
      account_id: ref(Sequelize, 'accounts'),
      name: { type: Sequelize.STRING(80), allowNull: false },
      institution: { type: Sequelize.STRING(80), allowNull: true },
      credit_limit: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      closing_day: { type: Sequelize.SMALLINT, allowNull: false },
      due_day: { type: Sequelize.SMALLINT, allowNull: false },
      color: { type: Sequelize.STRING(7), allowNull: true },
      status: { type: Sequelize.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      ...timestamps(Sequelize),
    });
    // RN045 e RN046
    await q('ALTER TABLE credit_cards ADD CONSTRAINT credit_cards_limit_positive CHECK (credit_limit > 0);');
    await q('ALTER TABLE credit_cards ADD CONSTRAINT credit_cards_closing_day CHECK (closing_day BETWEEN 1 AND 31);');
    await q('ALTER TABLE credit_cards ADD CONSTRAINT credit_cards_due_day CHECK (due_day BETWEEN 1 AND 31);');
    await queryInterface.addIndex('credit_cards', ['user_id'], { name: 'credit_cards_user_idx' });

    await queryInterface.createTable('invoices', {
      id: pk(Sequelize),
      user_id: ref(Sequelize, 'users', { onDelete: 'CASCADE' }),
      credit_card_id: ref(Sequelize, 'credit_cards', { onDelete: 'CASCADE' }),
      reference_month: { type: Sequelize.SMALLINT, allowNull: false },
      reference_year: { type: Sequelize.SMALLINT, allowNull: false },
      closing_date: { type: Sequelize.DATEONLY, allowNull: false },
      due_date: { type: Sequelize.DATEONLY, allowNull: false },
      // O total é a soma das parcelas; aqui fica o valor efetivamente pago
      paid_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: true },
      status: { type: Sequelize.ENUM('open', 'paid'), allowNull: false, defaultValue: 'open' },
      paid_at: { type: Sequelize.DATEONLY, allowNull: true },
      paid_account_id: ref(Sequelize, 'accounts', { nullable: true }),
      ...timestamps(Sequelize),
    });
    await q('ALTER TABLE invoices ADD CONSTRAINT invoices_month CHECK (reference_month BETWEEN 1 AND 12);');
    await queryInterface.addIndex('invoices', ['credit_card_id', 'reference_year', 'reference_month'], {
      name: 'invoices_card_period_unique',
      unique: true,
    });

    await queryInterface.createTable('purchases', {
      id: pk(Sequelize),
      user_id: ref(Sequelize, 'users', { onDelete: 'CASCADE' }),
      credit_card_id: ref(Sequelize, 'credit_cards', { onDelete: 'CASCADE' }),
      category_id: ref(Sequelize, 'categories'),
      description: { type: Sequelize.STRING(160), allowNull: false },
      total_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      purchase_date: { type: Sequelize.DATEONLY, allowNull: false },
      installments_count: { type: Sequelize.SMALLINT, allowNull: false },
      status: { type: Sequelize.ENUM('active', 'canceled'), allowNull: false, defaultValue: 'active' },
      ...timestamps(Sequelize),
    });
    // RN052 e RN053
    await q('ALTER TABLE purchases ADD CONSTRAINT purchases_total_positive CHECK (total_amount > 0);');
    await q('ALTER TABLE purchases ADD CONSTRAINT purchases_installments CHECK (installments_count BETWEEN 1 AND 48);');
    await queryInterface.addIndex('purchases', ['user_id', 'purchase_date'], { name: 'purchases_user_date_idx' });

    // A parcela vira um lançamento de despesa: é assim que entra nos relatórios por categoria
    await queryInterface.addColumn('transactions', 'credit_card_id', ref(Sequelize, 'credit_cards', { nullable: true, onDelete: 'SET NULL' }));

    await queryInterface.createTable('installments', {
      id: pk(Sequelize),
      purchase_id: ref(Sequelize, 'purchases', { onDelete: 'CASCADE' }),
      invoice_id: ref(Sequelize, 'invoices'),
      transaction_id: ref(Sequelize, 'transactions', { nullable: true, onDelete: 'SET NULL' }),
      installment_number: { type: Sequelize.SMALLINT, allowNull: false },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      due_date: { type: Sequelize.DATEONLY, allowNull: false },
      status: { type: Sequelize.ENUM('pending', 'paid', 'canceled'), allowNull: false, defaultValue: 'pending' },
      ...timestamps(Sequelize),
    });
    await q('ALTER TABLE installments ADD CONSTRAINT installments_amount_positive CHECK (amount > 0);');
    await queryInterface.addIndex('installments', ['purchase_id', 'installment_number'], {
      name: 'installments_purchase_number_unique',
      unique: true,
    });
    await queryInterface.addIndex('installments', ['invoice_id'], { name: 'installments_invoice_idx' });

    // RN050: o pagamento da fatura é uma única saída; o índice impede pagar a mesma fatura duas vezes
    await queryInterface.addColumn('financial_movements', 'invoice_id', ref(Sequelize, 'invoices', { nullable: true }));
    await queryInterface.addIndex('financial_movements', ['invoice_id', 'type'], {
      name: 'financial_movements_invoice_type_unique',
      unique: true,
      where: { invoice_id: { [Sequelize.Op.ne]: null } },
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('financial_movements', 'financial_movements_invoice_type_unique');
    await queryInterface.removeColumn('financial_movements', 'invoice_id');
    await queryInterface.dropTable('installments');
    await queryInterface.removeColumn('transactions', 'credit_card_id');
    await queryInterface.dropTable('purchases');
    await queryInterface.dropTable('invoices');
    await queryInterface.dropTable('credit_cards');
    for (const type of ['enum_credit_cards_status', 'enum_invoices_status', 'enum_purchases_status', 'enum_installments_status']) {
      await queryInterface.sequelize.query(`DROP TYPE IF EXISTS "${type}";`);
    }
  },
};
