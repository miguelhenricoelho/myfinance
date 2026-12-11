const service = require('./accounts.service');

const list = async (req, res) => res.json(await service.list(req.user.id, req.validated.query));
const get = async (req, res) => res.json(await service.get(req.user.id, req.params.id));
const create = async (req, res) => res.status(201).json(await service.create(req.user.id, req.body));
const update = async (req, res) => res.json(await service.update(req.user.id, req.params.id, req.body));
const remove = async (req, res) => res.json(await service.remove(req.user.id, req.params.id));
const balance = async (req, res) => res.json(await service.balance(req.user.id, req.params.id));
const movements = async (req, res) => res.json({ items: await service.movements(req.user.id, req.params.id) });

module.exports = { list, get, create, update, remove, balance, movements };
