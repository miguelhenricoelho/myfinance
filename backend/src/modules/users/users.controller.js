const service = require('./users.service');

const getProfile = async (req, res) => res.json({ user: await service.getProfile(req.user.id) });
const updateProfile = async (req, res) => res.json({ user: await service.updateProfile(req.user.id, req.body) });
const changePassword = async (req, res) => res.json(await service.changePassword(req.user.id, req.body));

const changeEmail = async (req, res) => {
  const result = await service.changeEmail(req.user.id, req.body);
  res.status(result.pending ? 202 : 200).json(result);
};

const exportData = async (req, res) => {
  const data = await service.exportData(req.user.id);
  const day = data.exportedAt.slice(0, 10);
  res.setHeader('Content-Disposition', `attachment; filename="meus-dados-myfinance-${day}.json"`);
  res.json(data);
};

const deleteAccount = async (req, res) => res.json(await service.deleteAccount(req.user.id, req.body));

module.exports = { getProfile, updateProfile, changePassword, changeEmail, exportData, deleteAccount };
