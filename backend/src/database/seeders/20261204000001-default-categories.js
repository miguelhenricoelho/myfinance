'use strict';

const { randomUUID } = require('crypto');

// Categorias padrão do briefing (seção 4.4). Ícones seguem os nomes da biblioteca Lucide.
const expense = [
  ['Alimentação', '#B5532F', 'utensils'],
  ['Moradia', '#8A4B2E', 'house'],
  ['Transporte', '#B8862A', 'car'],
  ['Saúde', '#A23B4B', 'heart-pulse'],
  ['Educação', '#2F5D7A', 'graduation-cap'],
  ['Lazer', '#7A4E8A', 'party-popper'],
  ['Compras', '#C26A3D', 'shopping-bag'],
  ['Contas domésticas', '#5E6B3A', 'receipt'],
  ['Assinaturas', '#4E5A8A', 'repeat'],
  ['Viagens', '#2E7A72', 'plane'],
  ['Outros', '#5E5A52', 'tag'],
];

const income = [
  ['Salário', '#3F7D5C', 'briefcase'],
  ['Freelance', '#1F5A45', 'laptop'],
  ['Vendas', '#5C8A3F', 'store'],
  ['Investimentos', '#0E3B2E', 'trending-up'],
  ['Rendimentos', '#4E7A6A', 'piggy-bank'],
  ['Outros', '#5E5A52', 'tag'],
];

const build = (list, type) =>
  list.map(([name, color, icon]) => ({
    id: randomUUID(),
    user_id: null,
    name,
    type,
    color,
    icon,
    is_default: true,
    status: 'active',
    created_at: new Date(),
    updated_at: new Date(),
  }));

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const [existing] = await queryInterface.sequelize.query(
      'SELECT COUNT(*)::int AS total FROM categories WHERE is_default = true;',
    );
    if (existing[0].total > 0) return;

    await queryInterface.bulkInsert('categories', [...build(expense, 'expense'), ...build(income, 'income')]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('categories', { is_default: true, user_id: null });
  },
};
