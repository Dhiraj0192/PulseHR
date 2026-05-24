const jwt = require('jsonwebtoken');
const env = require('../config/env');

function authRequired(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    const err = new Error('Unauthorized');
    err.status = 401;
    return next(err);
  }

  try {
    const payload = jwt.verify(token, env.jwt.accessSecret);
    req.user = {
      id: payload.sub,
      companyId: payload.companyId,
      departmentId: payload.departmentId || null,
      role: payload.role,
      email: payload.email,
      fullName: payload.fullName
    };
    return next();
  } catch (_error) {
    const err = new Error('Invalid or expired token');
    err.status = 401;
    return next(err);
  }
}

function requireRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      const err = new Error('Unauthorized');
      err.status = 401;
      return next(err);
    }
    if (!allowedRoles.includes(req.user.role)) {
      const err = new Error('Forbidden');
      err.status = 403;
      return next(err);
    }
    return next();
  };
}

module.exports = {
  authRequired,
  requireRoles
};
