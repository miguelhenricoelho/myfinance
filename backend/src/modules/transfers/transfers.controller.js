const service = require('./transfers.service');

const list = async (req, res) => res.json(await service.list(req.user.id, req.validated.query));
const get = async (req, res) => res.json(await service.get(req.user.id, req.params.id));
const create = async (req, res) => res.status(201).json(await service.create(req.user.id, req.body));
const cancel = async (req, res) => res.json(await service.cancel(req.user.id, req.params.id));

module.exports = { list, get, create, cancel };
