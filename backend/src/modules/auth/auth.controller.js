const authService = require('./auth.service');

const register = async (req, res) => {
  const result = await authService.register(req.body);
  res.status(result.verificationRequired ? 202 : 201).json(result);
};

const login = async (req, res) => {
  res.json(await authService.login(req.body));
};

const me = async (req, res) => {
  res.json({ user: req.user.toPublicJSON() });
};

const verifyEmail = async (req, res) => {
  res.json(await authService.verifyEmail(req.body));
};

const resendVerification = async (req, res) => {
  res.json(await authService.resendVerification(req.body));
};

const forgotPassword = async (req, res) => {
  res.json(await authService.forgotPassword(req.body));
};

const resetPassword = async (req, res) => {
  res.json(await authService.resetPassword(req.body));
};

module.exports = { register, login, me, verifyEmail, resendVerification, forgotPassword, resetPassword };
