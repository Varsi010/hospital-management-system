'use strict';

const router = require('express').Router();
const asyncHandler = require('../../utils/async-handler');
const { ok } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const { requirePermission } = require('../../middleware/authorize');
const service = require('./dashboard.service');

router.get('/summary', requirePermission('dashboard.view'), asyncHandler(async (req, res) => ok(res, await service.summary(ctxFrom(req)))));

module.exports = router;
