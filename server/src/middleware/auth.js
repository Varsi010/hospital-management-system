'use strict';

/**
 * Authentication middleware.
 * The browser holds an opaque random session token in an httpOnly cookie; the
 * database stores only its SHA-256 hash. Sessions expire after an absolute
 * lifetime and after a period of inactivity, and can be revoked (logout).
 */
const crypto = require('crypto');
const db = require('../database/db');
const { config } = require('../config/env');
const ApiError = require('../utils/api-error');
const asyncHandler = require('../utils/async-handler');
const { toSqlDateTime, parseSqlDateTime } = require('../utils/dates');
const { clearSessionCookie } = require('../utils/session-cookie');
const { loadUserContext } = require('../modules/auth/user-context');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function extractToken(req) {
  const fromCookie = req.cookies && req.cookies[config.session.cookieName];
  if (fromCookie) return fromCookie;
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

async function revokeSession(sessionId, reason) {
  await db('user_sessions')
    .where({ id: sessionId })
    .whereNull('revoked_at')
    .update({ revoked_at: toSqlDateTime(new Date()), revoke_reason: reason });
}

const authenticate = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) throw ApiError.unauthorized('Please sign in to continue.', 'AUTH_REQUIRED');

  const session = await db('user_sessions').where({ token_hash: hashToken(token) }).first();
  if (!session || session.revokedAt) {
    clearSessionCookie(res);
    throw ApiError.unauthorized('Your session is no longer valid. Please sign in again.', 'SESSION_INVALID');
  }

  const now = new Date();
  const expiresAt = parseSqlDateTime(session.expiresAt);
  const lastActivity = parseSqlDateTime(session.lastActivityAt);
  const idleDeadline = new Date(lastActivity.getTime() + config.session.idleMinutes * 60000);
  if (expiresAt <= now || idleDeadline <= now) {
    await revokeSession(session.id, 'EXPIRED');
    clearSessionCookie(res);
    throw ApiError.unauthorized('Your session has expired. Please sign in again.', 'SESSION_EXPIRED');
  }

  const user = await loadUserContext(session.userId);
  if (!user || !user.isActive) {
    await revokeSession(session.id, 'ACCOUNT_DISABLED');
    clearSessionCookie(res);
    throw ApiError.unauthorized('Your account is not active.', 'ACCOUNT_DISABLED');
  }

  // Sliding inactivity window (throttled to one write per minute).
  if (now - lastActivity > 60000) {
    await db('user_sessions').where({ id: session.id }).update({ last_activity_at: toSqlDateTime(now) });
  }

  req.user = user;
  req.sessionId = session.id;
  next();
});

/** Blocks everything except auth endpoints until a temporary password is changed. */
function enforcePasswordChange(req, res, next) {
  if (req.user && req.user.mustChangePassword) {
    return next(ApiError.forbidden('You must change your password before continuing.', 'PASSWORD_CHANGE_REQUIRED'));
  }
  return next();
}

module.exports = { authenticate, enforcePasswordChange, hashToken, extractToken, revokeSession };
