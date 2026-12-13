const service = require('./budgets.service');

const list = async (req, res) => res.json({ items: await service.list(req.user.id, req.validated.query) });
const get = async (req, res) => res.json(await service.progress(req.user.id, req.params.id));
const create = async (req, res) => res.status(201).json(await service.create(req.user.id, req.body));
const update = async (req, res) => res.json(await service.update(req.user.id, req.params.id, req.body));
const progress = async (req, res) => res.json(await service.progress(req.user.id, req.params.id));
const remove = async (req, res) => res.json(await service.remove(req.user.id, req.params.id));

module.exports = { list, get, create, update, progress, remove };
