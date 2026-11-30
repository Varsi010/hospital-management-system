'use strict';

/**
 * Knex configuration used by the CLI (migrations/seeds) and the application.
 * Library choice: Knex.js (+ mysql2 driver) - a mature SQL query builder with
 * built-in migrations, seeds, transactions and parameterised queries, while
 * keeping SQL visible and easy to understand for a university project.
 */
const path = require('path');
const { config } = require('../config/env');

module.exports = {
  client: 'mysql2',
  connection: {
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    charset: 'utf8mb4',
    // MySQL 8 default auth (caching_sha2_password) over a non-SSL connection
    // needs the server's RSA public key. See DB_ALLOW_PUBLIC_KEY_RETRIEVAL.
    allowPublicKeyRetrieval: config.db.allowPublicKeyRetrieval,
    // Return DATE/DATETIME as plain strings to avoid time-zone conversions.
    dateStrings: true,
    supportBigNumbers: true,
    // Convert TINYINT(1) (knex boolean) to real booleans.
    typeCast(field, next) {
      if (field.type === 'TINY' && field.length === 1) {
        const v = field.string();
        return v === null ? null : v === '1';
      }
      return next();
    },
  },
  pool: { min: 0, max: 10 },
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    tableName: 'knex_migrations',
  },
  seeds: {
    directory: path.join(__dirname, 'seeds'),
  },
};
