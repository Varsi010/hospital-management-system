'use strict';

const rateLimit = require('express-rate-limit');
const { config } = require('../config/env');

/** Limits login attempts per IP (successful logins are not counted). */
const loginLimiter = rateLimit({
  windowMs: config.loginRateLimit.windowMinutes * 60 * 1000,
  limit: config.loginRateLimit.max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: () => config.isTest,
  handler: (req, res) =>
    res.status(429).json({
      success: false,
      error: {
        code: 'TOO_MANY_ATTEMPTS',
        message: `Too many login attempts. Please wait ${config.loginRateLimit.windowMinutes} minutes and try again.`,
      },
    }),
});

module.exports = { loginLimiter };
