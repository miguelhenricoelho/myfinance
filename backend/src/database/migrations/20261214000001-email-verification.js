'use strict';

const id = (Sequelize) => ({
  type: Sequelize.UUID,
  primaryKey: true,
  defaultValue: Sequelize.literal('gen_random_uuid()'),
});

const userRef = (Sequelize) => ({
  type: Sequelize.UUID,
  allowNull: false,
  references: { model: 'users', key: 'id' },
  onUpdate: 'CASCADE',
  onDelete: 'CASCADE',
});

// Mesmo formato para os dois tipos de link enviados por e-mail: só o hash do token fica no banco
const tokenTable = (Sequelize) => ({
  id: id(Sequelize),
  user_id: userRef(Sequelize),
  token_hash: { type: Sequelize.STRING(64), allowNull: false, unique: true },
  expires_at: { type: Sequelize.DATE, allowNull: false },
  used_at: { type: Sequelize.DATE, allowNull: true },
  created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
});

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Conta criada e ainda não confirmada pelo e-mail
    await queryInterface.sequelize.query(`ALTER TYPE "enum_users_status" ADD VALUE IF NOT EXISTS 'pending';`);

    await queryInterface.addColumn('users', 'email_verified_at', { type: Sequelize.DATE, allowNull: true });
    // Lembrete de contas a vencer por e-mail (a pessoa pode desligar no perfil)
    await queryInterface.addColumn('users', 'notify_due_dates', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });
    await queryInterface.addColumn('users', 'last_reminder_on', { type: Sequelize.DATEONLY, allowNull: true });

    // Quem já existia antes da confirmação por e-mail conta como confirmado
    await queryInterface.sequelize.query(
      `UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL;`,
    );

    await queryInterface.createTable('email_verifications', tokenTable(Sequelize));
    await queryInterface.createTable('password_resets', tokenTable(Sequelize));
    await queryInterface.addIndex('email_verifications', ['user_id'], { name: 'email_verifications_user_idx' });
    await queryInterface.addIndex('password_resets', ['user_id'], { name: 'password_resets_user_idx' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('password_resets');
    await queryInterface.dropTable('email_verifications');
    await queryInterface.removeColumn('users', 'last_reminder_on');
    await queryInterface.removeColumn('users', 'notify_due_dates');
    await queryInterface.removeColumn('users', 'email_verified_at');
    // O Postgres não remove um valor de ENUM; contas pendentes voltam a ser inativas
    await queryInterface.sequelize.query(`UPDATE users SET status = 'inactive' WHERE status = 'pending';`);
  },
};
