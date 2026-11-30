'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./appointments.service');

exports.list = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.list(req.valid.query, ctxFrom(req));
  ok(res, rows, meta);
});
exports.calendar = asyncHandler(async (req, res) => ok(res, await service.calendar(req.valid.query, ctxFrom(req))));
exports.get = asyncHandler(async (req, res) => ok(res, await service.getById(req.valid.params.id, ctxFrom(req))));
exports.create = asyncHandler(async (req, res) => created(res, await service.create(req.valid.body, ctxFrom(req))));
exports.reschedule = asyncHandler(async (req, res) =>
  ok(res, await service.reschedule(req.valid.params.id, req.valid.body, ctxFrom(req)))
);
exports.cancel = asyncHandler(async (req, res) => ok(res, await service.cancel(req.valid.params.id, req.valid.body.reason, ctxFrom(req))));
exports.checkIn = asyncHandler(async (req, res) => ok(res, await service.checkIn(req.valid.params.id, ctxFrom(req))));
exports.complete = asyncHandler(async (req, res) => ok(res, await service.complete(req.valid.params.id, ctxFrom(req))));
exports.noShow = asyncHandler(async (req, res) => ok(res, await service.markNoShow(req.valid.params.id, ctxFrom(req))));
