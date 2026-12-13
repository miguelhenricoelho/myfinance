const service = require('./users.service');

const getProfile = async (req, res) => res.json({ user: await service.getProfile(req.user.id) });
const updateProfile = async (req, res) => res.json({ user: await service.updateProfile(req.user.id, req.body) });
const changePassword = async (req, res) => res.json(await service.changePassword(req.user.id, req.body));

module.exports = { getProfile, updateProfile, changePassword };
