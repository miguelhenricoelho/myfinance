'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('accounts', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
      },
      // RN013: cada conta pertence a um único usuário
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(80), allowNull: false },
      type: {
        type: Sequelize.ENUM('checking', 'savings', 'wallet', 'digital', 'cash', 'other'),
        allowNull: false,
      },
      institution: { type: Sequelize.STRING(80), allowNull: true },
      // RN014: saldo inicial informado no cadastro
      initial_balance: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
      },
      // RN016: contas com movimentações são desativadas, não excluídas
      status: {
        type: Sequelize.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active',
      },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.addIndex('accounts', ['user_id', 'status'], { name: 'accounts_user_status_idx' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('accounts');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_accounts_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_accounts_status";');
  },
};
