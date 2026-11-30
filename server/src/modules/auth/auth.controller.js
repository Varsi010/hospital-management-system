'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const { config } = require('../../config/env');
const { setSessionCookie, clearSessionCookie } = require('../../utils/session-cookie');
const { extractToken } = require('../../middleware/auth');
const service = require('./auth.service');

function sessionInfo() {
  return { idleMinutes: config.session.idleMinutes, absoluteHours: config.session.absoluteHours };
}

exports.login = asyncHandler(async (req, res) => {
  const { token, user } = await service.login(req.valid.body, { ip: req.ip, userAgent: req.get('user-agent') });
  setSessionCookie(res, token);
  ok(res, { user, session: sessionInfo() });
});

exports.logout = asyncHandler(async (req, res) => {
  await service.logout(extractToken(req), { ip: req.ip });
  clearSessionCookie(res);
  ok(res, { loggedOut: true });
});

exports.me = asyncHandler(async (req, res) => {
  ok(res, { user: req.user, session: sessionInfo() });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await service.changePassword(req.user.id, req.sessionId, req.valid.body, ctxFrom(req));
  ok(res, { user });
});
