const authService = require('./auth.service');

const register = async (req, res) => {
  const session = await authService.register(req.body);
  res.status(201).json(session);
};

const login = async (req, res) => {
  const session = await authService.login(req.body);
  res.json(session);
};

const me = async (req, res) => {
  res.json({ user: req.user.toPublicJSON() });
};

module.exports = { register, login, me };
