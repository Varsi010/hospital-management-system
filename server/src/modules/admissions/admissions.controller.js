'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./admissions.service');

exports.listWards = asyncHandler(async (req, res) => ok(res, await service.listWards()));
exports.createWard = asyncHandler(async (req, res) => created(res, await service.createWard(req.valid.body, ctxFrom(req))));
exports.updateWard = asyncHandler(async (req, res) => ok(res, await service.updateWard(req.valid.params.id, req.valid.body, ctxFrom(req))));

exports.list = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.list(req.valid.query);
  ok(res, rows, meta);
});
exports.get = asyncHandler(async (req, res) => ok(res, await service.getById(req.valid.params.id)));
exports.admit = asyncHandler(async (req, res) => created(res, await service.admit(req.valid.body, ctxFrom(req))));
exports.update = asyncHandler(async (req, res) => ok(res, await service.update(req.valid.params.id, req.valid.body, ctxFrom(req))));
exports.discharge = asyncHandler(async (req, res) => ok(res, await service.discharge(req.valid.params.id, req.valid.body, ctxFrom(req))));
