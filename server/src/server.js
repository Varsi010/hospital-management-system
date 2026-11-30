'use strict';

const fs = require('fs');
const { config } = require('./config/env');
const { createApp } = require('./app');
const db = require('./database/db');

// Private upload directory (never served statically).
fs.mkdirSync(config.uploads.dir, { recursive: true });

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`HMS API listening on http://localhost:${config.port}/api (${config.nodeEnv})`);
});

db.raw('SELECT 1')
  .then(() => console.log(`Connected to MySQL database "${config.db.database}" at ${config.db.host}:${config.db.port}`))
  .catch((err) => {
    console.error(`Could not connect to MySQL (${err.code || err.message}).`);
    console.error('Check the DB_* settings in server/.env, that MySQL is running, and that you ran "npm run db:setup".');
  });

function shutdown(signal) {
  console.log(`${signal} received - shutting down...`);
  server.close(() => {
    db.destroy().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
