'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./laboratory.service');

exports.listTests = asyncHandler(async (req, res) => ok(res, await service.listTests(req.valid.query)));
exports.createTest = asyncHandler(async (req, res) => created(res, await service.createTest(req.valid.body, ctxFrom(req))));
exports.updateTest = asyncHandler(async (req, res) => ok(res, await service.updateTest(req.valid.params.id, req.valid.body, ctxFrom(req))));

exports.listRequests = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.listRequests(req.valid.query);
  ok(res, rows, meta);
});
exports.getRequest = asyncHandler(async (req, res) => ok(res, await service.getRequest(req.valid.params.id)));
exports.createRequest = asyncHandler(async (req, res) => created(res, await service.createRequest(req.valid.body, ctxFrom(req))));
exports.collectSample = asyncHandler(async (req, res) => ok(res, await service.collectSample(req.valid.params.id, req.valid.body, ctxFrom(req))));
exports.enterResults = asyncHandler(async (req, res) => ok(res, await service.enterResults(req.valid.params.id, req.valid.body, ctxFrom(req))));
exports.cancelRequest = asyncHandler(async (req, res) => ok(res, await service.cancelRequest(req.valid.params.id, req.valid.body, ctxFrom(req))));
