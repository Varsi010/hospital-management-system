'use strict';

/**
 * In-memory cache of role -> permission codes, loaded from the database.
 * Invalidated whenever role permissions are edited.
 */
const db = require('../../database/db');

let cache = null;
let loading = null;

async function load() {
  const rows = await db('role_permissions as rp')
    .join('permissions as p', 'p.id', 'rp.permission_id')
    .select('rp.role_id', 'p.code');
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.roleId)) map.set(r.roleId, []);
    map.get(r.roleId).push(r.code);
  }
  cache = map;
  return map;
}

async function getPermissionsForRole(roleId) {
  let map = cache;
  if (!map) {
    if (!loading) loading = load().finally(() => { loading = null; });
    map = await loading;
  }
  return map.get(roleId) || [];
}

function invalidatePermissionCache() {
  cache = null;
}

module.exports = { getPermissionsForRole, invalidatePermissionCache };
