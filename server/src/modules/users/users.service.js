'use strict';

const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { paginate, like } = require('../../utils/pagination');
const { hashPassword } = require('../../utils/password');
const { writeAudit } = require('../../utils/audit');
const { toSqlDateTime } = require('../../utils/dates');

function baseQuery() {
  return db('users as u')
    .join('roles as r', 'r.id', 'u.role_id')
    .leftJoin('employees as e', 'e.id', 'u.employee_id')
    .select(
      'u.id',
      'u.username',
      'u.email',
      'u.full_name',
      'u.is_active',
      'u.must_change_password',
      'u.last_login_at',
      'u.created_at',
      'u.employee_id',
      'u.role_id',
      'r.code as role_code',
      'r.name as role_name',
      'e.employee_no',
      db.raw("CONCAT(e.first_name, ' ', e.last_name) as employee_name")
    );
}

async function list(q) {
  const query = baseQuery();
  if (q.search) {
    const s = like(q.search);
    query.where((b) => b.where('u.username', 'like', s).orWhere('u.full_name', 'like', s).orWhere('u.email', 'like', s));
  }
  if (q.roleId) query.where('u.role_id', q.roleId);
  if (q.status === 'active') query.where('u.is_active', true);
  if (q.status === 'inactive') query.where('u.is_active', false);
  return paginate(
    query,
    q,
    { username: 'u.username', fullName: 'u.full_name', role: 'r.name', lastLoginAt: 'u.last_login_at', createdAt: 'u.created_at' },
    { by: 'createdAt', dir: 'desc' }
  );
}

async function getById(id) {
  const user = await baseQuery().where('u.id', id).first();
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

async function assertUnique({ username, email }, excludeId) {
  const errors = [];
  if (username) {
    const q = db('users').where({ username });
    if (excludeId) q.whereNot('id', excludeId);
    if (await q.first('id')) errors.push({ field: 'username', message: 'This username is already taken' });
  }
  if (email) {
    const q = db('users').where({ email });
    if (excludeId) q.whereNot('id', excludeId);
    if (await q.first('id')) errors.push({ field: 'email', message: 'This email is already used by another account' });
  }
  if (errors.length) throw ApiError.conflict('Username or email already in use.', 'DUPLICATE', errors);
}

async function assertEmployeeLinkable(employeeId, excludeUserId) {
  if (!employeeId) return;
  const emp = await db('employees').where({ id: employeeId }).first('id');
  if (!emp) throw ApiError.validation('Selected employee does not exist.', [{ field: 'employeeId', message: 'Employee not found' }]);
  const q = db('users').where({ employee_id: employeeId });
  if (excludeUserId) q.whereNot('id', excludeUserId);
  if (await q.first('id')) {
    throw ApiError.conflict('This employee is already linked to another user account.', 'DUPLICATE', [
      { field: 'employeeId', message: 'Already linked to another account' },
    ]);
  }
}

async function getRole(roleId) {
  const role = await db('roles').where({ id: roleId }).first();
  if (!role) throw ApiError.validation('Selected role does not exist.', [{ field: 'roleId', message: 'Role not found' }]);
  return role;
}

/** Prevents removing the last active administrator. */
async function assertAnotherActiveAdmin(conn, excludeUserId) {
  const row = await conn('users as u')
    .join('roles as r', 'r.id', 'u.role_id')
    .where('r.code', 'ADMIN')
    .where('u.is_active', true)
    .whereNot('u.id', excludeUserId)
    .count({ total: '*' })
    .first();
  if (Number(row.total) === 0) {
    throw ApiError.conflict('At least one active administrator account must remain.', 'LAST_ADMIN');
  }
}

async function create(data, ctx) {
  await assertUnique(data);
  const role = await getRole(data.roleId);
  await assertEmployeeLinkable(data.employeeId);
  const passwordHash = await hashPassword(data.password);

  const id = await db.transaction(async (trx) => {
    const [newId] = await trx('users').insert({
      username: data.username,
      email: data.email || null,
      full_name: data.fullName,
      password_hash: passwordHash,
      role_id: role.id,
      employee_id: data.employeeId || null,
      is_active: true,
      must_change_password: true, // temporary password must be changed at first login
    });
    await writeAudit(trx, ctx, 'USER_CREATED', 'user', newId, { username: data.username, role: role.code });
    return newId;
  });
  return getById(id);
}

async function update(id, data, ctx) {
  const existing = await getById(id);
  await assertUnique({ email: data.email }, id);
  const role = await getRole(data.roleId);
  await assertEmployeeLinkable(data.employeeId, id);

  if (existing.roleId !== role.id) {
    if (ctx.user.id === id) throw ApiError.forbidden('You cannot change your own role.', 'SELF_ROLE_CHANGE');
    if (existing.roleCode === 'ADMIN') await assertAnotherActiveAdmin(db, id);
  }

  await db.transaction(async (trx) => {
    await trx('users').where({ id }).update({
      full_name: data.fullName,
      email: data.email || null,
      role_id: role.id,
      employee_id: data.employeeId || null,
    });
    await writeAudit(trx, ctx, 'USER_UPDATED', 'user', id, {
      roleChanged: existing.roleId !== role.id ? { from: existing.roleCode, to: role.code } : undefined,
    });
  });
  return getById(id);
}

async function setStatus(id, isActive, ctx) {
  const existing = await getById(id);
  if (!isActive && ctx.user.id === id) throw ApiError.forbidden('You cannot deactivate your own account.', 'SELF_DEACTIVATE');
  if (!isActive && existing.roleCode === 'ADMIN') await assertAnotherActiveAdmin(db, id);

  await db.transaction(async (trx) => {
    await trx('users').where({ id }).update({ is_active: isActive });
    if (!isActive) {
      await trx('user_sessions')
        .where({ user_id: id })
        .whereNull('revoked_at')
        .update({ revoked_at: toSqlDateTime(new Date()), revoke_reason: 'DEACTIVATED' });
    }
    await writeAudit(trx, ctx, isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED', 'user', id);
  });
  return getById(id);
}

/** Administrator-driven password reset (academic scope): sets a temporary password. */
async function resetPassword(id, newPassword, ctx) {
  await getById(id);
  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (trx) => {
    await trx('users').where({ id }).update({ password_hash: passwordHash, must_change_password: true });
    await trx('user_sessions')
      .where({ user_id: id })
      .whereNull('revoked_at')
      .update({ revoked_at: toSqlDateTime(new Date()), revoke_reason: 'PASSWORD_RESET' });
    await writeAudit(trx, ctx, 'PASSWORD_RESET', 'user', id);
  });
  return { reset: true };
}

/** Employees without a user account (for linking), optionally including one already linked. */
async function employeeOptions({ includeEmployeeId, search }) {
  const q = db('employees as e')
    .leftJoin('users as u', 'u.employee_id', 'e.id')
    .leftJoin('departments as d', 'd.id', 'e.department_id')
    .whereNot('e.status', 'INACTIVE')
    .where((b) => {
      b.whereNull('u.id');
      if (includeEmployeeId) b.orWhere('e.id', includeEmployeeId);
    })
    .select('e.id', 'e.employee_no', 'e.first_name', 'e.last_name', 'e.employee_type', 'd.name as department_name')
    .orderBy('e.first_name')
    .limit(200);
  if (search) {
    const s = like(search);
    q.where((b) => b.where('e.first_name', 'like', s).orWhere('e.last_name', 'like', s).orWhere('e.employee_no', 'like', s));
  }
  return q;
}

module.exports = { list, getById, create, update, setStatus, resetPassword, employeeOptions };
