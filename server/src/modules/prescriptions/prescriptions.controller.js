'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./prescriptions.service');

exports.list = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.list(req.valid.query);
  ok(res, rows, meta);
});
exports.get = asyncHandler(async (req, res) => ok(res, await service.getById(req.valid.params.id)));
exports.create = asyncHandler(async (req, res) => created(res, await service.create(req.valid.body, ctxFrom(req))));
exports.cancel = asyncHandler(async (req, res) => ok(res, await service.cancel(req.valid.params.id, req.valid.body.reason, ctxFrom(req))));
exports.dispense = asyncHandler(async (req, res) => ok(res, await service.dispense(req.valid.params.id, req.valid.body, ctxFrom(req))));
