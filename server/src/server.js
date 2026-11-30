'use strict';

const fs = require('fs');
const { config } = require('./config/env');
const { createApp } = require('./app');
const db = require('./database/db');

// Private upload directory (never served statically).
fs.mkdirSync(config.uploads.dir, { recursive: true });

const app = createApp();
let server;

// MySQL is mandatory: verify the connection (and that migrations ran) before
// accepting any requests. If it fails, exit instead of running without data.
async function start() {
  try {
    await db.raw('SELECT 1');
    console.log(`Connected to MySQL database "${config.db.database}" at ${config.db.host}:${config.db.port}`);
    const hasTables = await db.schema.hasTable('users');
    if (!hasTables) {
      throw Object.assign(new Error('tables missing'), { code: 'SCHEMA_NOT_MIGRATED' });
    }
  } catch (err) {
    console.error(`Could not use MySQL (${err.code || err.message}).`);
    if (err.code === 'SCHEMA_NOT_MIGRATED') {
      console.error('The database exists but has no tables. Run "npm run db:setup" (or "npm run db:migrate --prefix server").');
    } else {
      console.error('Check the DB_* settings in server/.env, that the MySQL service is running, and that you ran "npm run db:setup".');
    }
    await db.destroy().catch(() => {});
    process.exit(1);
  }

  server = app.listen(config.port, () => {
    console.log(`HMS API listening on http://localhost:${config.port}/api (${config.nodeEnv})`);
  });
}

start();

function shutdown(signal) {
  console.log(`${signal} received - shutting down...`);
  if (!server) {
    db.destroy().finally(() => process.exit(0));
    return;
  }
  server.close(() => {
    db.destroy().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
