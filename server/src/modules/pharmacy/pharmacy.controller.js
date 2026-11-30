'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./pharmacy.service');

exports.listMedicines = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.listMedicines(req.valid.query);
  ok(res, rows, meta);
});
exports.medicineOptions = asyncHandler(async (req, res) => ok(res, await service.medicineOptions(req.valid.query)));
exports.getMedicine = asyncHandler(async (req, res) => ok(res, await service.getMedicine(req.valid.params.id)));
exports.createMedicine = asyncHandler(async (req, res) => created(res, await service.createMedicine(req.valid.body, ctxFrom(req))));
exports.updateMedicine = asyncHandler(async (req, res) => ok(res, await service.updateMedicine(req.valid.params.id, req.valid.body, ctxFrom(req))));
exports.stockIn = asyncHandler(async (req, res) => ok(res, await service.stockIn(req.valid.params.id, req.valid.body, ctxFrom(req))));
exports.adjustStock = asyncHandler(async (req, res) => ok(res, await service.adjustStock(req.valid.params.id, req.valid.body, ctxFrom(req))));
exports.listMovements = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.listMovements(req.valid.query);
  ok(res, rows, meta);
});
exports.alerts = asyncHandler(async (req, res) => ok(res, await service.alerts()));
