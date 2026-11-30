'use strict';

const router = require('express').Router();
const db = require('../../database/db');
const asyncHandler = require('../../utils/async-handler');
const { ok } = require('../../utils/response');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { paginate, like } = require('../../utils/pagination');
const { listQuery, optionalId, optionalText, optionalDate } = require('../../utils/validators');

const querySchema = listQuery({
  userId: optionalId,
  action: optionalText(60),
  entityType: optionalText(60),
  dateFrom: optionalDate,
  dateTo: optionalDate,
});

router.get(
  '/',
  requirePermission('audit.view'),
  validate({ query: querySchema }),
  asyncHandler(async (req, res) => {
    const q = req.valid.query;
    const query = db('audit_logs as a')
      .leftJoin('users as u', 'u.id', 'a.user_id')
      .select('a.id', 'a.action', 'a.entity_type', 'a.entity_id', 'a.details', 'a.ip_address', 'a.created_at', 'a.user_id', 'u.username', 'u.full_name');
    if (q.userId) query.where('a.user_id', q.userId);
    if (q.action) query.where('a.action', q.action);
    if (q.entityType) query.where('a.entity_type', q.entityType);
    if (q.dateFrom) query.where('a.created_at', '>=', `${q.dateFrom} 00:00:00`);
    if (q.dateTo) query.where('a.created_at', '<=', `${q.dateTo} 23:59:59`);
    if (q.search) {
      const s = like(q.search);
      query.where((b) => b.where('a.action', 'like', s).orWhere('u.username', 'like', s).orWhere('a.entity_type', 'like', s));
    }
    const { rows, meta } = await paginate(query, q, { createdAt: 'a.created_at', action: 'a.action', username: 'u.username' }, { by: 'createdAt', dir: 'desc' });
    ok(res, rows, meta);
  })
);

router.get(
  '/actions',
  requirePermission('audit.view'),
  asyncHandler(async (req, res) => ok(res, await db('audit_logs').distinct('action').orderBy('action').pluck('action')))
);

module.exports = router;
