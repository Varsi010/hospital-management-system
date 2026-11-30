'use strict';

/**
 * Application database instance (data-access layer).
 * Rows returned by queries are converted to camelCase keys; column names in
 * queries/inserts stay snake_case (matching the schema).
 */
const knex = require('knex');
const knexConfig = require('./knexfile');
const { camelizeResult } = require('../utils/case');

const db = knex({
  ...knexConfig,
  postProcessResponse: (result) => camelizeResult(result),
});

module.exports = db;
