'use strict';

const ref = (Sequelize, model, onDelete = 'RESTRICT') => ({
  type: Sequelize.UUID,
  allowNull: false,
  references: { model, key: 'id' },
  onUpdate: 'CASCADE',
  onDelete,
});

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('recurring_expenses', {
      id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal('gen_random_uuid()') },
      user_id: ref(Sequelize, 'users', 'CASCADE'),
      account_id: ref(Sequelize, 'accounts'),
      category_id: ref(Sequelize, 'categories'),
      description: { type: Sequelize.STRING(160), allowNull: false },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      frequency: {
        type: Sequelize.ENUM('weekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'),
        allowNull: false,
      },
      start_date: { type: Sequelize.DATEONLY, allowNull: false },
      // RN042: data final opcional
      end_date: { type: Sequelize.DATEONLY, allowNull: true },
      // Dia de vencimento nas frequências mensais (1 a 31; meses curtos usam o último dia)
      due_day: { type: Sequelize.SMALLINT, allowNull: true },
      // Próxima data que ainda não virou lançamento
      next_occurrence: { type: Sequelize.DATEONLY, allowNull: true },
      status: { type: Sequelize.ENUM('active', 'paused', 'ended'), allowNull: false, defaultValue: 'active' },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.sequelize.query(
      'ALTER TABLE recurring_expenses ADD CONSTRAINT recurring_amount_positive CHECK (amount > 0);',
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE recurring_expenses ADD CONSTRAINT recurring_dates CHECK (end_date IS NULL OR end_date >= start_date);',
    );
    await queryInterface.addIndex('recurring_expenses', ['user_id', 'status'], { name: 'recurring_user_status_idx' });

    await queryInterface.addColumn('transactions', 'recurrence_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: { model: 'recurring_expenses', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    // RN041: uma ocorrência por recorrência e data, nunca duplicada
    await queryInterface.addIndex('transactions', ['recurrence_id', 'competence_date'], {
      name: 'transactions_recurrence_date_unique',
      unique: true,
      where: { recurrence_id: { [Sequelize.Op.ne]: null } },
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('transactions', 'transactions_recurrence_date_unique');
    await queryInterface.removeColumn('transactions', 'recurrence_id');
    await queryInterface.dropTable('recurring_expenses');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_recurring_expenses_frequency";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_recurring_expenses_status";');
  },
};
