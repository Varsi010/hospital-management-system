'use strict';

const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { writeAudit } = require('../../utils/audit');
const { LOCKED_ROLES } = require('../../config/permissions');
const { invalidatePermissionCache } = require('./permission-cache');

async function listRoles() {
  const roles = await db('roles as r')
    .leftJoin('users as u', 'u.role_id', 'r.id')
    .groupBy('r.id')
    .select('r.id', 'r.code', 'r.name', 'r.description', db.raw('COUNT(u.id) as user_count'))
    .orderBy('r.id');
  const perms = await db('role_permissions as rp').join('permissions as p', 'p.id', 'rp.permission_id').select('rp.role_id', 'p.code');
  return roles.map((r) => ({
    ...r,
    userCount: Number(r.userCount),
    locked: LOCKED_ROLES.includes(r.code),
    permissions: perms.filter((p) => p.roleId === r.id).map((p) => p.code),
  }));
}

function listPermissions() {
  return db('permissions').select('id', 'code', 'module', 'description').orderBy(['module', 'code']);
}

async function updateRolePermissions(roleId, codes, ctx) {
  const role = await db('roles').where({ id: roleId }).first();
  if (!role) throw ApiError.notFound('Role not found');
  if (LOCKED_ROLES.includes(role.code)) {
    throw ApiError.forbidden('The Administrator role permissions are locked to prevent lock-out.', 'ROLE_LOCKED');
  }
  const unique = [...new Set(codes)];
  const permissions = unique.length ? await db('permissions').whereIn('code', unique).select('id', 'code') : [];
  if (permissions.length !== unique.length) {
    const known = permissions.map((p) => p.code);
    throw ApiError.validation('Unknown permission codes', unique.filter((c) => !known.includes(c)).map((c) => ({ field: 'permissions', message: `Unknown permission: ${c}` })));
  }

  const before = await db('role_permissions as rp').join('permissions as p', 'p.id', 'rp.permission_id').where('rp.role_id', roleId).pluck('p.code');

  await db.transaction(async (trx) => {
    await trx('role_permissions').where({ role_id: roleId }).del();
    if (permissions.length) {
      await trx('role_permissions').insert(permissions.map((p) => ({ role_id: roleId, permission_id: p.id })));
    }
    await writeAudit(trx, ctx, 'ROLE_PERMISSIONS_UPDATED', 'role', roleId, {
      role: role.code,
      added: unique.filter((c) => !before.includes(c)),
      removed: before.filter((c) => !unique.includes(c)),
    });
  });
  invalidatePermissionCache();
  return (await listRoles()).find((r) => r.id === roleId);
}

module.exports = { listRoles, listPermissions, updateRolePermissions };
