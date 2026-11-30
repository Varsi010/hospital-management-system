'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../../database/db');
const { config } = require('../../config/env');
const ApiError = require('../../utils/api-error');
const { verifyPassword, hashPassword, BCRYPT_ROUNDS } = require('../../utils/password');
const { writeAudit } = require('../../utils/audit');
const { toSqlDateTime, addMinutes } = require('../../utils/dates');
const { hashToken } = require('../../middleware/auth');
const { loadUserContext } = require('./user-context');

// Used to keep response time similar when the username does not exist.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-not-a-password', BCRYPT_ROUNDS);

async function login({ username, password }, meta) {
  const ctx = { user: null, ip: meta.ip };
  const user = await db('users')
    .where('username', username)
    .orWhere('email', username.toLowerCase())
    .first('id', 'username', 'password_hash', 'is_active');

  const valid = await verifyPassword(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !valid) {
    await writeAudit(db, ctx, 'LOGIN_FAILED', 'user', user ? user.id : null, { username });
    throw ApiError.unauthorized('Invalid username or password.', 'INVALID_CREDENTIALS');
  }
  if (!user.isActive) {
    await writeAudit(db, { user: { id: user.id }, ip: meta.ip }, 'LOGIN_BLOCKED', 'user', user.id, { reason: 'inactive' });
    throw ApiError.forbidden('This account has been deactivated. Please contact an administrator.', 'ACCOUNT_DISABLED');
  }

  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  await db('user_sessions').insert({
    user_id: user.id,
    token_hash: hashToken(token),
    expires_at: toSqlDateTime(addMinutes(now, config.session.absoluteHours * 60)),
    last_activity_at: toSqlDateTime(now),
    ip_address: meta.ip ? String(meta.ip).slice(0, 45) : null,
    user_agent: meta.userAgent ? String(meta.userAgent).slice(0, 255) : null,
  });
  await db('users').where({ id: user.id }).update({ last_login_at: toSqlDateTime(now) });
  await writeAudit(db, { user: { id: user.id }, ip: meta.ip }, 'LOGIN', 'user', user.id);

  return { token, user: await loadUserContext(user.id) };
}

async function logout(token, meta) {
  if (!token) return;
  const session = await db('user_sessions').where({ token_hash: hashToken(token) }).first();
  if (!session || session.revokedAt) return;
  await db('user_sessions').where({ id: session.id }).update({ revoked_at: toSqlDateTime(new Date()), revoke_reason: 'LOGOUT' });
  await writeAudit(db, { user: { id: session.userId }, ip: meta.ip }, 'LOGOUT', 'user', session.userId);
}

async function changePassword(userId, sessionId, { currentPassword, newPassword }, ctx) {
  const user = await db('users').where({ id: userId }).first('id', 'password_hash');
  if (!user) throw ApiError.notFound('User not found');
  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw ApiError.validation('Current password is incorrect.', [
      { field: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  }
  const passwordHash = await hashPassword(newPassword);
  const now = toSqlDateTime(new Date());
  await db.transaction(async (trx) => {
    await trx('users').where({ id: userId }).update({
      password_hash: passwordHash,
      must_change_password: false,
      password_changed_at: now,
    });
    // Sign out other devices; keep the current session.
    await trx('user_sessions')
      .where({ user_id: userId })
      .whereNot('id', sessionId)
      .whereNull('revoked_at')
      .update({ revoked_at: now, revoke_reason: 'PASSWORD_CHANGED' });
    await writeAudit(trx, ctx, 'PASSWORD_CHANGED', 'user', userId);
  });
  return loadUserContext(userId);
}

module.exports = { login, logout, changePassword };
