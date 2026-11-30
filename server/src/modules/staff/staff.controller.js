'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./staff.service');

exports.list = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.list(req.valid.query);
  ok(res, rows, meta);
});
exports.get = asyncHandler(async (req, res) => ok(res, await service.getById(req.valid.params.id)));
exports.create = asyncHandler(async (req, res) => created(res, await service.create(req.valid.body, ctxFrom(req))));
exports.update = asyncHandler(async (req, res) => ok(res, await service.update(req.valid.params.id, req.valid.body, ctxFrom(req))));
exports.setStatus = asyncHandler(async (req, res) =>
  ok(res, await service.setStatus(req.valid.params.id, req.valid.body.status, ctxFrom(req)))
);

exports.attendanceSheet = asyncHandler(async (req, res) => ok(res, await service.attendanceSheet(req.valid.query)));
exports.saveAttendance = asyncHandler(async (req, res) => ok(res, await service.saveAttendance(req.valid.body, ctxFrom(req))));
exports.attendanceHistory = asyncHandler(async (req, res) =>
  ok(res, await service.attendanceHistory(req.valid.params.id, req.valid.query))
);

exports.listLeave = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.listLeave(req.valid.query);
  ok(res, rows, meta);
});
exports.createLeave = asyncHandler(async (req, res) => created(res, await service.createLeave(req.valid.body, ctxFrom(req))));
exports.setLeaveStatus = asyncHandler(async (req, res) =>
  ok(res, await service.setLeaveStatus(req.valid.params.id, req.valid.body, ctxFrom(req)))
);
