'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./doctors.service');

exports.list = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.list(req.valid.query);
  ok(res, rows, meta);
});
exports.options = asyncHandler(async (req, res) => ok(res, await service.options(req.valid.query)));
exports.get = asyncHandler(async (req, res) => ok(res, await service.getById(req.valid.params.id)));
exports.create = asyncHandler(async (req, res) => created(res, await service.create(req.valid.body, ctxFrom(req))));
exports.update = asyncHandler(async (req, res) => ok(res, await service.update(req.valid.params.id, req.valid.body, ctxFrom(req))));
exports.setStatus = asyncHandler(async (req, res) =>
  ok(res, await service.setStatus(req.valid.params.id, req.valid.body.isActive, ctxFrom(req)))
);
exports.getSchedules = asyncHandler(async (req, res) => ok(res, await service.getSchedules(req.valid.params.id)));
exports.replaceSchedules = asyncHandler(async (req, res) =>
  ok(res, await service.replaceSchedules(req.valid.params.id, req.valid.body.schedules, ctxFrom(req)))
);
exports.availability = asyncHandler(async (req, res) =>
  ok(res, await service.availability(req.valid.params.id, req.valid.query.date))
);
