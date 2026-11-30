'use strict';

/**
 * Converts snake_case column names returned by MySQL into camelCase keys so the
 * API speaks camelCase consistently. Only the top level of each row is
 * converted (JSON column contents are left untouched).
 */
function toCamel(key) {
  return key.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
}

function camelizeObject(obj) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj) || obj instanceof Date || Buffer.isBuffer(obj)) {
    return obj;
  }
  const out = {};
  for (const key of Object.keys(obj)) out[toCamel(key)] = obj[key];
  return out;
}

function camelizeResult(result) {
  if (Array.isArray(result)) {
    // knex.raw() on mysql returns [rows, fields]
    return result.map((item) => (Array.isArray(item) ? item.map(camelizeObject) : camelizeObject(item)));
  }
  return camelizeObject(result);
}

module.exports = { toCamel, camelizeObject, camelizeResult };
