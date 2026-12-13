const jwt = require('jsonwebtoken');
const { jwt: jwtConfig } = require('../../config/env');

const ISSUER = 'myfinance-api';

// RN004: JWT assinado identifica o usuário nas rotas protegidas
const signToken = (user) =>
  jwt.sign({ role: user.role }, jwtConfig.secret, {
    subject: user.id,
    expiresIn: jwtConfig.expiresIn,
    issuer: ISSUER,
  });

const verifyToken = (token) => jwt.verify(token, jwtConfig.secret, { issuer: ISSUER });

module.exports = { signToken, verifyToken };
