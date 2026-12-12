const service = require('./goals.service');

const list = async (req, res) => res.json({ items: await service.list(req.user.id, req.validated.query) });
const get = async (req, res) => res.json(await service.get(req.user.id, req.params.id));
const create = async (req, res) => res.status(201).json(await service.create(req.user.id, req.body));
const update = async (req, res) => res.json(await service.update(req.user.id, req.params.id, req.body));
const archive = async (req, res) => res.json(await service.archive(req.user.id, req.params.id));
const addContribution = async (req, res) => res.status(201).json(await service.addContribution(req.user.id, req.params.id, req.body));
const history = async (req, res) => res.json({ items: await service.history(req.user.id, req.params.id) });

module.exports = { list, get, create, update, archive, addContribution, history };
