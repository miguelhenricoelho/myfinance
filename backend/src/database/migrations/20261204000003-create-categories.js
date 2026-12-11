'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('categories', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
      },
      // Nulo para as categorias padrão (globais)
      user_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(60), allowNull: false },
      // RN018: toda categoria é de receita ou de despesa
      type: { type: Sequelize.ENUM('income', 'expense'), allowNull: false },
      color: { type: Sequelize.STRING(7), allowNull: false, defaultValue: '#5E5A52' },
      icon: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'tag' },
      // RN020: categorias padrão não podem ser excluídas pelo usuário
      is_default: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      // RN021 e RN022: categorias são desativadas, não excluídas
      status: {
        type: Sequelize.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active',
      },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.addIndex('categories', ['user_id', 'type'], { name: 'categories_user_type_idx' });

    // Uma categoria padrão não pode se repetir com o mesmo nome e tipo
    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX categories_default_unique
      ON categories (type, lower(name))
      WHERE user_id IS NULL;
    `);

    // O mesmo usuário não pode ter duas categorias iguais
    await queryInterface.sequelize.query(`
      CREATE UNIQUE INDEX categories_user_unique
      ON categories (user_id, type, lower(name))
      WHERE user_id IS NOT NULL;
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('categories');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_categories_type";');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_categories_status";');
  },
};
