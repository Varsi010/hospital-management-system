'use strict';

const router = require('express').Router();
const asyncHandler = require('../../utils/async-handler');
const { ok } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { dateRangeQuery, optionalId } = require('../../utils/validators');
const service = require('./reports.service');

const range = dateRangeQuery();
const appointmentRange = dateRangeQuery({ doctorId: optionalId, departmentId: optionalId });

router.get('/patients', requirePermission('reports.patients'), validate({ query: range }), asyncHandler(async (req, res) => ok(res, await service.patients(req.valid.query))));
router.get(
  '/appointments',
  requirePermission('reports.appointments'),
  validate({ query: appointmentRange }),
  asyncHandler(async (req, res) => ok(res, await service.appointments(req.valid.query, ctxFrom(req))))
);
router.get('/revenue', requirePermission('reports.revenue'), validate({ query: range }), asyncHandler(async (req, res) => ok(res, await service.revenue(req.valid.query))));
router.get('/pharmacy', requirePermission('reports.pharmacy'), validate({ query: range }), asyncHandler(async (req, res) => ok(res, await service.pharmacy(req.valid.query))));
router.get('/laboratory', requirePermission('reports.laboratory'), validate({ query: range }), asyncHandler(async (req, res) => ok(res, await service.laboratory(req.valid.query))));
router.get('/staff', requirePermission('reports.staff'), validate({ query: range }), asyncHandler(async (req, res) => ok(res, await service.staff(req.valid.query))));

module.exports = router;
