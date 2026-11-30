'use strict';

/**
 * Inserts/updates the seven roles and all permission codes, then assigns the
 * default permissions to each role. Safe to re-run: roles that already have
 * permissions keep their (possibly customised) set, except locked roles
 * (Administrator) which are always reset to the full default set.
 */
const { ROLES, PERMISSIONS, ROLE_DEFAULTS, LOCKED_ROLES } = require('../../config/permissions');

exports.seed = async function seed(knex) {
  for (const role of ROLES) {
    await knex('roles')
      .insert({ code: role.code, name: role.name, description: role.description })
      .onConflict('code')
      .merge(['name', 'description']);
  }

  for (const [code, module, description] of PERMISSIONS) {
    await knex('permissions').insert({ code, module, description }).onConflict('code').merge(['module', 'description']);
  }

  const roles = await knex('roles').select('id', 'code');
  const permissions = await knex('permissions').select('id', 'code');
  const permissionId = new Map(permissions.map((p) => [p.code, p.id]));

  for (const role of roles) {
    const defaults = ROLE_DEFAULTS[role.code] || [];
    const locked = LOCKED_ROLES.includes(role.code);
    const existing = await knex('role_permissions').where({ role_id: role.id }).count({ c: '*' }).first();
    if (Number(existing.c) > 0 && !locked) continue;
    if (locked) await knex('role_permissions').where({ role_id: role.id }).del();
    const rows = defaults.filter((code) => permissionId.has(code)).map((code) => ({ role_id: role.id, permission_id: permissionId.get(code) }));
    if (rows.length) await knex('role_permissions').insert(rows);
  }

  console.log(`Seeded ${roles.length} roles and ${permissions.length} permissions.`);
};
