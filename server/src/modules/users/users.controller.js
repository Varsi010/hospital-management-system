'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./users.service');

exports.list = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.list(req.valid.query);
  ok(res, rows, meta);
});

exports.get = asyncHandler(async (req, res) => ok(res, await service.getById(req.valid.params.id)));

exports.create = asyncHandler(async (req, res) => created(res, await service.create(req.valid.body, ctxFrom(req))));

exports.update = asyncHandler(async (req, res) =>
  ok(res, await service.update(req.valid.params.id, req.valid.body, ctxFrom(req)))
);

exports.setStatus = asyncHandler(async (req, res) =>
  ok(res, await service.setStatus(req.valid.params.id, req.valid.body.isActive, ctxFrom(req)))
);

exports.resetPassword = asyncHandler(async (req, res) =>
  ok(res, await service.resetPassword(req.valid.params.id, req.valid.body.newPassword, ctxFrom(req)))
);

exports.employeeOptions = asyncHandler(async (req, res) => ok(res, await service.employeeOptions(req.valid.query)));
