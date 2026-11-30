'use strict';

const db = require('../../database/db');
const { getPermissionsForRole } = require('../roles/permission-cache');

/**
 * Loads the signed-in user's profile, role, effective permissions and the
 * linked employee/doctor ids (used for "own records" rules).
 */
async function loadUserContext(userId) {
  const row = await db('users as u')
    .join('roles as r', 'r.id', 'u.role_id')
    .leftJoin('employees as e', 'e.id', 'u.employee_id')
    .leftJoin('doctors as d', 'd.employee_id', 'u.employee_id')
    .where('u.id', userId)
    .first(
      'u.id',
      'u.username',
      'u.email',
      'u.full_name',
      'u.is_active',
      'u.must_change_password',
      'u.employee_id',
      'u.role_id',
      'u.last_login_at',
      'r.code as role_code',
      'r.name as role_name',
      'd.id as doctor_id',
      'e.department_id'
    );
  if (!row) return null;

  const permissions = await getPermissionsForRole(row.roleId);
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.fullName,
    isActive: Boolean(row.isActive),
    mustChangePassword: Boolean(row.mustChangePassword),
    employeeId: row.employeeId || null,
    doctorId: row.doctorId || null,
    departmentId: row.departmentId || null,
    lastLoginAt: row.lastLoginAt,
    role: { id: row.roleId, code: row.roleCode, name: row.roleName },
    permissions,
  };
}

module.exports = { loadUserContext };
