const service = require('./admin.service');

module.exports = {
  stats: async (req, res) => res.json(await service.stats()),
  listUsers: async (req, res) => res.json(await service.listUsers(req.validated.query)),
  setUserStatus: async (req, res) => res.json(await service.setUserStatus(req.user.id, req.params.id, req.body.status)),
  listCategories: async (req, res) => res.json({ items: await service.listDefaultCategories() }),
  createCategory: async (req, res) => res.status(201).json(await service.createDefaultCategory(req.body)),
  updateCategory: async (req, res) => res.json(await service.updateDefaultCategory(req.params.id, req.body)),
};
