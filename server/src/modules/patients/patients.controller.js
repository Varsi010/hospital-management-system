'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./patients.service');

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

exports.listDocuments = asyncHandler(async (req, res) => ok(res, await service.listDocuments(req.valid.params.id)));
exports.addDocument = asyncHandler(async (req, res) =>
  created(res, await service.addDocument(req.valid.params.id, req.file, req.valid.body.description, ctxFrom(req)))
);
exports.downloadDocument = asyncHandler(async (req, res) => {
  const { id, docId } = req.valid.params;
  const file = await service.getDocumentFile(id, docId, ctxFrom(req));
  res.setHeader('Cache-Control', 'no-store');
  res.download(file.filePath, file.fileName);
});
exports.deleteDocument = asyncHandler(async (req, res) => {
  const { id, docId } = req.valid.params;
  ok(res, await service.deleteDocument(id, docId, ctxFrom(req)));
});
