const { Op, fn, col, where: sqlWhere } = require('sequelize');
const { Category, Transaction, BudgetCategory, Purchase, RecurringExpense } = require('../../database');
const AppError = require('../../utils/AppError');

const serialize = (category, usage = 0) => ({
  id: category.id,
  name: category.name,
  type: category.type,
  color: category.color,
  icon: category.icon,
  isDefault: category.isDefault,
  status: category.status,
  usage,
});

// Categorias visíveis para o usuário: as padrão (globais) e as dele
const visibleTo = (userId) => ({ [Op.or]: [{ userId }, { userId: null, isDefault: true }] });

const usageByCategory = async (userId) => {
  const rows = await Transaction.findAll({
    attributes: ['categoryId', [fn('COUNT', col('id')), 'total']],
    where: { userId },
    group: ['categoryId'],
    raw: true,
  });
  return new Map(rows.map((r) => [r.categoryId, Number(r.total)]));
};

const list = async (userId, { type, status }) => {
  const where = { ...visibleTo(userId) };
  if (type) where.type = type;
  if (status !== 'all') where.status = status;

  const [categories, usage] = await Promise.all([
    Category.findAll({
      where,
      order: [
        ['type', 'ASC'],
        ['isDefault', 'DESC'],
        ['name', 'ASC'],
      ],
    }),
    usageByCategory(userId),
  ]);

  return categories.map((c) => serialize(c, usage.get(c.id) || 0));
};

const ensureUniqueName = async (userId, { name, type }, ignoreId) => {
  const clash = await Category.findOne({
    where: {
      ...visibleTo(userId),
      type,
      ...(ignoreId && { id: { [Op.ne]: ignoreId } }),
      [Op.and]: [sqlWhere(fn('lower', col('name')), name.toLowerCase())],
    },
  });
  if (clash) throw AppError.conflict(`Já existe uma categoria chamada "${clash.name}".`, 'CATEGORY_EXISTS');
};

// RN019: o usuário pode criar categorias próprias
const create = async (userId, data) => {
  await ensureUniqueName(userId, data);
  const category = await Category.create({ ...data, userId, isDefault: false });
  return serialize(category);
};

// Só as categorias do próprio usuário podem ser alteradas (RN006, RN020)
const findEditable = async (userId, id) => {
  const category = await Category.findOne({ where: { id, ...visibleTo(userId) } });
  if (!category) throw AppError.notFound('Categoria não encontrada.');
  if (category.isDefault) {
    throw AppError.forbidden('Categorias padrão não podem ser alteradas nem excluídas.', 'DEFAULT_CATEGORY');
  }
  return category;
};

const update = async (userId, id, data) => {
  const category = await findEditable(userId, id);
  if (data.name) await ensureUniqueName(userId, { name: data.name, type: category.type }, id);
  await category.update(data);
  const usage = await Transaction.count({ where: { categoryId: id } });
  return serialize(category, usage);
};

/**
 * RN021: categoria usada em lançamentos não é apagada, é desativada.
 * RN022: categoria desativada não aparece para novos lançamentos.
 */
const remove = async (userId, id) => {
  const category = await findEditable(userId, id);
  const counts = await Promise.all([
    Transaction.count({ where: { categoryId: id } }),
    BudgetCategory.count({ where: { categoryId: id } }),
    Purchase.count({ where: { categoryId: id } }),
    RecurringExpense.count({ where: { categoryId: id } }),
  ]);

  if (counts.some((count) => count > 0)) {
    await category.update({ status: 'inactive' });
    return { action: 'deactivated', message: 'A categoria está em uso, então foi desativada em vez de excluída.' };
  }

  await category.destroy();
  return { action: 'deleted', message: 'Categoria excluída.' };
};

module.exports = { list, create, update, remove, visibleTo };
