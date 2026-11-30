'use strict';

/**
 * Creates the configured MySQL database if it does not exist yet.
 * Usage: npm run db:create   (uses DB_* values from server/.env)
 */
const mysql = require('mysql2/promise');
const { config } = require('../config/env');

async function main() {
  const { host, port, user, password, database } = config.db;
  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error(`Invalid database name "${database}". Use letters, numbers and underscores only.`);
  }
  // Connect to the server WITHOUT selecting a database: the database may not
  // exist yet, and selecting it would fail with ER_BAD_DB_ERROR.
  const conn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    allowPublicKeyRetrieval: config.db.allowPublicKeyRetrieval,
  });
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log(`Database "${database}" is ready on ${host}:${port}.`);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Could not create the database:', err.message);
  console.error('Check DB_HOST, DB_PORT, DB_USER and DB_PASSWORD in server/.env and that MySQL is running.');
  process.exit(1);
});
