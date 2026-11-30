'use strict';

const asyncHandler = require('../../utils/async-handler');
const { ok, created } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const service = require('./billing.service');

exports.unbilled = asyncHandler(async (req, res) => ok(res, await service.unbilledCharges(req.valid.params.patientId)));

exports.listInvoices = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.listInvoices(req.valid.query);
  ok(res, rows, meta);
});
exports.getInvoice = asyncHandler(async (req, res) => ok(res, await service.getInvoice(req.valid.params.id)));
exports.createInvoice = asyncHandler(async (req, res) => created(res, await service.createInvoice(req.valid.body, ctxFrom(req))));
exports.cancelInvoice = asyncHandler(async (req, res) => ok(res, await service.cancelInvoice(req.valid.params.id, req.valid.body.reason, ctxFrom(req))));
exports.recordPayment = asyncHandler(async (req, res) => created(res, await service.recordPayment(req.valid.params.id, req.valid.body, ctxFrom(req))));

exports.listPayments = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.listPayments(req.valid.query);
  ok(res, rows, meta);
});
exports.getPayment = asyncHandler(async (req, res) => ok(res, await service.getPayment(req.valid.params.id)));
