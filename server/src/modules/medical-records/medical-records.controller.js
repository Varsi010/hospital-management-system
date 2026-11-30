'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./medical-records.service');

exports.list = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.list(req.valid.query, ctxFrom(req));
  ok(res, rows, meta);
});
exports.get = asyncHandler(async (req, res) => ok(res, await service.getById(req.valid.params.id, ctxFrom(req))));
exports.create = asyncHandler(async (req, res) => created(res, await service.create(req.valid.body, ctxFrom(req))));
exports.update = asyncHandler(async (req, res) => ok(res, await service.update(req.valid.params.id, req.valid.body, ctxFrom(req))));

exports.listNursing = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.listNursingNotes(req.valid.query);
  ok(res, rows, meta);
});
exports.createNursing = asyncHandler(async (req, res) => created(res, await service.createNursingNote(req.valid.body, ctxFrom(req))));
