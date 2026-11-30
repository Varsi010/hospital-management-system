'use strict';

/**
 * Builds the "actor context" passed from controllers into services, so that
 * services do not depend on Express request objects.
 */
function ctxFrom(req) {
  return { user: req.user, ip: req.ip };
}

function hasPermission(user, permission) {
  return Boolean(user && Array.isArray(user.permissions) && user.permissions.includes(permission));
}

function isRole(user, roleCode) {
  return Boolean(user && user.role && user.role.code === roleCode);
}

module.exports = { ctxFrom, hasPermission, isRole };
