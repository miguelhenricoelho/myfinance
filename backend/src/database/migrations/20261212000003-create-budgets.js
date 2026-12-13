'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('budgets', {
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
      // RN069: orçamento vinculado a um mês e ano
      month: { type: Sequelize.SMALLINT, allowNull: false },
      year: { type: Sequelize.SMALLINT, allowNull: false },
      status: {
        type: Sequelize.ENUM('active', 'archived'),
        allowNull: false,
        defaultValue: 'active',
      },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.sequelize.query(
      'ALTER TABLE budgets ADD CONSTRAINT budgets_valid_month CHECK (month BETWEEN 1 AND 12);',
    );
    // Um orçamento por mês para cada usuário
    await queryInterface.addConstraint('budgets', {
      type: 'unique',
      fields: ['user_id', 'year', 'month'],
      name: 'budgets_user_period_unique',
    });

    // RN070: limite por categoria
    await queryInterface.createTable('budget_categories', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
      },
      budget_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'budgets', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      category_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'categories', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      limit_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.sequelize.query(
      'ALTER TABLE budget_categories ADD CONSTRAINT budget_categories_limit_positive CHECK (limit_amount > 0);',
    );
    await queryInterface.addConstraint('budget_categories', {
      type: 'unique',
      fields: ['budget_id', 'category_id'],
      name: 'budget_categories_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('budget_categories');
    await queryInterface.dropTable('budgets');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_budgets_status";');
  },
};
