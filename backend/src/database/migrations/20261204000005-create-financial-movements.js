'use strict';

/**
 * Movimentações são o único registro que altera o saldo das contas.
 * Um lançamento pendente não gera movimentação (RN027, RN034).
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('financial_movements', {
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
      account_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'accounts', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      transaction_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'transactions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      // A chave estrangeira para transfers é criada junto com a tabela, na Parte 3
      transfer_id: { type: Sequelize.UUID, allowNull: true },
      type: { type: Sequelize.ENUM('in', 'out'), allowNull: false },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      movement_date: { type: Sequelize.DATEONLY, allowNull: false },
      description: { type: Sequelize.STRING(160), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.addConstraint('financial_movements', {
      type: 'check',
      fields: ['amount'],
      where: { amount: { [Sequelize.Op.gt]: 0 } },
      name: 'financial_movements_amount_positive',
    });

    // RN039: um lançamento gera no máximo uma movimentação de cada sentido
    // (a entrada/saída original e, se cancelado, a sua reversão)
    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX financial_movements_transaction_type_unique
      ON financial_movements (transaction_id, type)
      WHERE transaction_id IS NOT NULL;
    `);

    await queryInterface.addIndex('financial_movements', ['account_id', 'movement_date'], { name: 'financial_movements_account_date_idx' });
    await queryInterface.addIndex('financial_movements', ['user_id', 'movement_date'], { name: 'financial_movements_user_date_idx' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('financial_movements');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_financial_movements_type";');
  },
};
