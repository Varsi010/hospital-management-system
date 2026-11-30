'use strict';

const SENSITIVE_KEYS = ['password', 'newPassword', 'currentPassword', 'confirmPassword', 'passwordHash', 'token'];

function scrub(details) {
  if (!details || typeof details !== 'object') return details;
  const out = Array.isArray(details) ? [] : {};
  for (const [k, v] of Object.entries(details)) {
    if (SENSITIVE_KEYS.includes(k)) continue;
    out[k] = v && typeof v === 'object' ? scrub(v) : v;
  }
  return out;
}

/**
 * Writes an audit trail entry. Pass the active transaction as `conn` so the
 * audit record is committed/rolled back together with the change it describes.
 *
 * @param conn   knex instance or transaction
 * @param ctx    { user, ip } actor context (may be null for system actions)
 */
async function writeAudit(conn, ctx, action, entityType, entityId, details) {
  await conn('audit_logs').insert({
    user_id: ctx && ctx.user ? ctx.user.id : null,
    action,
    entity_type: entityType || null,
    entity_id: entityId === undefined || entityId === null ? null : String(entityId),
    details: details ? JSON.stringify(scrub(details)) : null,
    ip_address: ctx && ctx.ip ? String(ctx.ip).slice(0, 45) : null,
  });
}

/** Returns the list of keys whose values differ between two objects. */
function changedFields(before, after) {
  return Object.keys(after).filter((k) => after[k] !== undefined && String(after[k] ?? '') !== String(before[k] ?? ''));
}

module.exports = { writeAudit, changedFields };
