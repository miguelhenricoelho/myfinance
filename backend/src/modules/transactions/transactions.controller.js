const { generateDue } = require('../recurrences/recurrences.service');
const service = require('./transactions.service');

// Antes de listar, lança as ocorrências das despesas recorrentes que já chegaram (RN040)
const list = async (req, res) => {
  await generateDue(req.user.id);
  res.json(await service.list(req.user.id, req.validated.query));
};
const get = async (req, res) => res.json(await service.get(req.user.id, req.params.id));
const create = async (req, res) => res.status(201).json(await service.create(req.user.id, req.body));
const update = async (req, res) => res.json(await service.update(req.user.id, req.params.id, req.body));
const pay = async (req, res) => res.json(await service.pay(req.user.id, req.params.id, req.body));
const receive = async (req, res) => res.json(await service.receive(req.user.id, req.params.id, req.body));
const cancel = async (req, res) => res.json(await service.cancel(req.user.id, req.params.id));
const remove = async (req, res) => res.json(await service.remove(req.user.id, req.params.id));

module.exports = { list, get, create, update, pay, receive, cancel, remove };
