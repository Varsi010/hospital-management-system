'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./visits.service');

exports.list = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.list(req.valid.query, ctxFrom(req));
  ok(res, rows, meta);
});
exports.create = asyncHandler(async (req, res) => created(res, await service.create(req.valid.body, ctxFrom(req))));
exports.setStatus = asyncHandler(async (req, res) => ok(res, await service.setStatus(req.valid.params.id, req.valid.body, ctxFrom(req))));
