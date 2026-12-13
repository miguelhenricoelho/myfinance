'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('financial_goals', {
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
      name: { type: Sequelize.STRING(80), allowNull: false },
      description: { type: Sequelize.STRING(240), allowNull: true },
      target_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      start_date: { type: Sequelize.DATEONLY, allowNull: false, defaultValue: Sequelize.literal('CURRENT_DATE') },
      deadline: { type: Sequelize.DATEONLY, allowNull: true },
      color: { type: Sequelize.STRING(7), allowNull: false, defaultValue: '#1F5A45' },
      // RN067: "completed" quando o valor é atingido
      status: {
        type: Sequelize.ENUM('active', 'completed', 'archived'),
        allowNull: false,
        defaultValue: 'active',
      },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    // RN063: valor desejado maior que zero
    await queryInterface.sequelize.query(
      'ALTER TABLE financial_goals ADD CONSTRAINT financial_goals_target_positive CHECK (target_amount > 0);',
    );
    await queryInterface.addIndex('financial_goals', ['user_id', 'status'], { name: 'financial_goals_user_status_idx' });

    // RN066 e RN068: aportes e retiradas com histórico próprio
    await queryInterface.createTable('goal_contributions', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
      },
      goal_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'financial_goals', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      type: { type: Sequelize.ENUM('deposit', 'withdrawal'), allowNull: false },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      movement_date: { type: Sequelize.DATEONLY, allowNull: false },
      description: { type: Sequelize.STRING(160), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.sequelize.query(
      'ALTER TABLE goal_contributions ADD CONSTRAINT goal_contributions_amount_positive CHECK (amount > 0);',
    );
    await queryInterface.addIndex('goal_contributions', ['goal_id', 'movement_date'], { name: 'goal_contributions_goal_date_idx' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('goal_contributions');
    await queryInterface.dropTable('financial_goals');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_goal_contributions_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_financial_goals_status";');
  },
};
