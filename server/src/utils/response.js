'use strict';

/**
 * Consistent JSON response shape:
 *   success: { success: true, data, meta? }
 *   error:   { success: false, error: { code, message, details? } }  (see error-handler)
 */
function ok(res, data, meta, status = 200) {
  const body = { success: true, data: data === undefined ? null : data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

function created(res, data) {
  return ok(res, data, undefined, 201);
}

module.exports = { ok, created };
