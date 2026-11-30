'use strict';

const { config } = require('../config/env');

function baseOptions() {
  return {
    httpOnly: true, // not readable from JavaScript (mitigates XSS token theft)
    sameSite: 'lax', // not sent on cross-site POSTs (mitigates CSRF)
    secure: config.session.cookieSecure,
    path: '/',
  };
}

function setSessionCookie(res, token) {
  res.cookie(config.session.cookieName, token, {
    ...baseOptions(),
    maxAge: config.session.absoluteHours * 60 * 60 * 1000,
  });
}

function clearSessionCookie(res) {
  res.clearCookie(config.session.cookieName, baseOptions());
}

module.exports = { setSessionCookie, clearSessionCookie };
