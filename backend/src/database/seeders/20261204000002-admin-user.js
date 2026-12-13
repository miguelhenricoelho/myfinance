'use strict';

const path = require('path');
const { randomUUID } = require('crypto');
const bcrypt = require('bcrypt');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '..', '.env'), quiet: true });

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password) {
      console.warn('ADMIN_EMAIL ou ADMIN_PASSWORD ausente no .env: administrador não criado.');
      return;
    }
    if (password.length < 8) {
      throw new Error('ADMIN_PASSWORD precisa ter no mínimo 8 caracteres (RN002).');
    }

    const [found] = await queryInterface.sequelize.query('SELECT id FROM users WHERE email = :email;', {
      replacements: { email },
    });
    if (found.length > 0) return;

    await queryInterface.bulkInsert('users', [
      {
        id: randomUUID(),
        name: process.env.ADMIN_NAME || 'Administrador',
        email,
        password_hash: await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS) || 12),
        role: 'admin',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (email) await queryInterface.bulkDelete('users', { email, role: 'admin' });
  },
};
