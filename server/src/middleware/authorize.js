'use strict';

const ApiError = require('../utils/api-error');

/** Requires ALL of the listed permissions. */
function requirePermission(...permissions) {
  return (req, res, next) => {
    const have = (req.user && req.user.permissions) || [];
    if (permissions.every((p) => have.includes(p))) return next();
    return next(ApiError.forbidden());
  };
}

/** Requires AT LEAST ONE of the listed permissions. */
function requireAnyPermission(...permissions) {
  return (req, res, next) => {
    const have = (req.user && req.user.permissions) || [];
    if (permissions.some((p) => have.includes(p))) return next();
    return next(ApiError.forbidden());
  };
}

module.exports = { requirePermission, requireAnyPermission };
