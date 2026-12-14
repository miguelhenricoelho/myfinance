const service = require('./credit-cards.service');

module.exports = {
  list: async (req, res) => res.json(await service.list(req.user.id, req.validated.query)),
  get: async (req, res) => res.json(await service.get(req.user.id, req.params.id)),
  create: async (req, res) => res.status(201).json(await service.create(req.user.id, req.body)),
  update: async (req, res) => res.json(await service.update(req.user.id, req.params.id, req.body)),
  remove: async (req, res) => res.json(await service.remove(req.user.id, req.params.id)),
  listInvoices: async (req, res) => res.json(await service.listInvoices(req.user.id, req.params.id)),
  getInvoice: async (req, res) => res.json(await service.getInvoice(req.user.id, req.params.id)),
  payInvoice: async (req, res) => res.json(await service.payInvoice(req.user.id, req.params.id, req.body)),
  listPurchases: async (req, res) => res.json(await service.listPurchases(req.user.id, req.validated.query)),
  getPurchase: async (req, res) => res.json(await service.getPurchase(req.user.id, req.params.id)),
  listInstallments: async (req, res) => res.json(await service.listInstallments(req.user.id, req.params.id)),
  createPurchase: async (req, res) => res.status(201).json(await service.createPurchase(req.user.id, req.body)),
  cancelPurchase: async (req, res) => res.json(await service.cancelPurchase(req.user.id, req.params.id)),
};
