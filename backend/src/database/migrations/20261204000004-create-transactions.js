'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('transactions', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      // RN026: todo lançamento está vinculado a uma conta
      account_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'accounts', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      // RN025 e RN033: categoria obrigatória
      category_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'categories', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      type: { type: Sequelize.ENUM('income', 'expense'), allowNull: false },
      // RN023 e RN031: descrição obrigatória
      description: { type: Sequelize.STRING(160), allowNull: false },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      competence_date: { type: Sequelize.DATEONLY, allowNull: false },
      due_date: { type: Sequelize.DATEONLY, allowNull: true },
      payment_date: { type: Sequelize.DATEONLY, allowNull: true },
      // "Vencida" (RN037) é calculada na consulta: pendente com vencimento passado
      status: {
        type: Sequelize.ENUM('pending', 'paid', 'received', 'canceled'),
        allowNull: false,
        defaultValue: 'pending',
      },
      notes: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    // RN024 e RN032: valor maior que zero
    await queryInterface.addConstraint('transactions', {
      type: 'check',
      fields: ['amount'],
      where: { amount: { [Sequelize.Op.gt]: 0 } },
      name: 'transactions_amount_positive',
    });

    // RN036: lançamento pago ou recebido precisa de data de pagamento
    await queryInterface.sequelize.query(`
      ALTER TABLE transactions
      ADD CONSTRAINT transactions_settled_has_payment_date
      CHECK (status NOT IN ('paid', 'received') OR payment_date IS NOT NULL);
    `);

    // Receita só pode ser recebida; despesa só pode ser paga
    await queryInterface.sequelize.query(`
      ALTER TABLE transactions
      ADD CONSTRAINT transactions_status_matches_type
      CHECK (
        (type = 'income'  AND status IN ('pending', 'received', 'canceled')) OR
        (type = 'expense' AND status IN ('pending', 'paid', 'canceled'))
      );
    `);

    await queryInterface.addIndex('transactions', ['user_id', 'competence_date'], { name: 'transactions_user_competence_idx' });
    await queryInterface.addIndex('transactions', ['user_id', 'status'], { name: 'transactions_user_status_idx' });
    await queryInterface.addIndex('transactions', ['account_id'], { name: 'transactions_account_idx' });
    await queryInterface.addIndex('transactions', ['category_id'], { name: 'transactions_category_idx' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('transactions');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_transactions_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_transactions_status";');
  },
};
