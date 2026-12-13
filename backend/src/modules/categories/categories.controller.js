const service = require('./categories.service');

const list = async (req, res) => res.json({ items: await service.list(req.user.id, req.validated.query) });
const create = async (req, res) => res.status(201).json(await service.create(req.user.id, req.body));
const update = async (req, res) => res.json(await service.update(req.user.id, req.params.id, req.body));
const remove = async (req, res) => res.json(await service.remove(req.user.id, req.params.id));

module.exports = { list, create, update, remove };
