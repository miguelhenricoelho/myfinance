const service = require('./recurrences.service');

module.exports = {
  list: async (req, res) => res.json(await service.list(req.user.id, req.validated.query)),
  get: async (req, res) => res.json(await service.get(req.user.id, req.params.id)),
  create: async (req, res) => res.status(201).json(await service.create(req.user.id, req.body)),
  update: async (req, res) => res.json(await service.update(req.user.id, req.params.id, req.body)),
  pause: async (req, res) => res.json(await service.pause(req.user.id, req.params.id)),
  resume: async (req, res) => res.json(await service.resume(req.user.id, req.params.id)),
  end: async (req, res) => res.json(await service.end(req.user.id, req.params.id)),
};
