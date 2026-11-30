'use strict';

/**
 * Centralised configuration. Every environment-dependent value is read here
 * (from server/.env) so nothing is hard-coded elsewhere in the code base.
 */
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function str(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

function int(name, fallback) {
  const v = parseInt(process.env[name], 10);
  return Number.isFinite(v) ? v : fallback;
}

function bool(name, fallback) {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
}

const nodeEnv = str('NODE_ENV', 'development');
const isTest = nodeEnv === 'test';
const serverRoot = path.resolve(__dirname, '../..');

const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest,
  port: int('PORT', 5000),
  clientOrigins: str('CLIENT_ORIGIN', 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  trustProxy: bool('TRUST_PROXY', false),

  db: {
    host: str('DB_HOST', 'localhost'),
    port: int('DB_PORT', 3306),
    user: str('DB_USER', 'root'),
    password: str('DB_PASSWORD', ''),
    database: isTest ? str('DB_NAME_TEST', 'hms_db_test') : str('DB_NAME', 'hms_db'),
    allowPublicKeyRetrieval: bool('DB_ALLOW_PUBLIC_KEY_RETRIEVAL', true),
  },

  session: {
    cookieName: str('SESSION_COOKIE_NAME', 'hms_session'),
    absoluteHours: int('SESSION_ABSOLUTE_HOURS', 8),
    idleMinutes: int('SESSION_IDLE_MINUTES', 30),
    cookieSecure: bool('COOKIE_SECURE', nodeEnv === 'production'),
  },

  loginRateLimit: {
    windowMinutes: int('LOGIN_RATE_LIMIT_WINDOW_MINUTES', 15),
    max: int('LOGIN_RATE_LIMIT_MAX', 10),
  },

  app: {
    hospitalName: str('HOSPITAL_NAME', 'Demo General Hospital'),
    hospitalAddress: str('HOSPITAL_ADDRESS', ''),
    hospitalPhone: str('HOSPITAL_PHONE', ''),
    currencyCode: str('CURRENCY_CODE', 'LKR'),
    locale: str('CURRENCY_LOCALE', 'en-LK'),
    nearExpiryDays: int('NEAR_EXPIRY_DAYS', 60),
  },

  uploads: {
    dir: path.resolve(serverRoot, str('UPLOAD_DIR', 'uploads')),
    maxMb: int('MAX_UPLOAD_MB', 5),
  },

  serveClient: bool('SERVE_CLIENT', false),
  clientDistDir: path.resolve(serverRoot, str('CLIENT_DIST_DIR', '../client/dist')),

  seed: {
    adminUsername: str('ADMIN_USERNAME', 'admin'),
    adminEmail: str('ADMIN_EMAIL', ''),
    adminFullName: str('ADMIN_FULL_NAME', 'System Administrator'),
    adminPassword: str('ADMIN_PASSWORD', ''),
    demoData: bool('SEED_DEMO_DATA', true),
    demoPassword: str('SEED_DEMO_PASSWORD', ''),
  },
};

module.exports = { config };
