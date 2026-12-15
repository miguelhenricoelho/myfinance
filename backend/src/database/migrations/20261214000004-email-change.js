'use strict';

/** Troca de e-mail: o link de confirmação vai para o endereço novo, que fica guardado junto do token. */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('email_verifications', 'new_email', {
      type: Sequelize.STRING(160),
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('email_verifications', 'new_email');
  },
};
