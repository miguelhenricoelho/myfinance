'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('transfers', {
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
      source_account_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'accounts', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      destination_account_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'accounts', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      transfer_date: { type: Sequelize.DATEONLY, allowNull: false },
      description: { type: Sequelize.STRING(160), allowNull: true },
      status: {
        type: Sequelize.ENUM('completed', 'canceled'),
        allowNull: false,
        defaultValue: 'completed',
      },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    // RN059: valor maior que zero
    await queryInterface.sequelize.query(
      'ALTER TABLE transfers ADD CONSTRAINT transfers_amount_positive CHECK (amount > 0);',
    );
    // RN058: origem diferente do destino
    await queryInterface.sequelize.query(
      'ALTER TABLE transfers ADD CONSTRAINT transfers_different_accounts CHECK (source_account_id <> destination_account_id);',
    );

    await queryInterface.addIndex('transfers', ['user_id', 'transfer_date'], { name: 'transfers_user_date_idx' });

    // A chave estrangeira das movimentações que ficou pendente na Parte 1
    await queryInterface.addConstraint('financial_movements', {
      type: 'foreign key',
      fields: ['transfer_id'],
      name: 'financial_movements_transfer_id_fkey',
      references: { table: 'transfers', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });

    // Cada transferência gera no máximo uma saída e uma entrada por conta (e, se cancelada, os estornos)
    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX financial_movements_transfer_unique
      ON financial_movements (transfer_id, account_id, type)
      WHERE transfer_id IS NOT NULL;
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('DROP INDEX IF EXISTS financial_movements_transfer_unique;');
    await queryInterface.removeConstraint('financial_movements', 'financial_movements_transfer_id_fkey');
    await queryInterface.dropTable('transfers');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_transfers_status";');
  },
};
