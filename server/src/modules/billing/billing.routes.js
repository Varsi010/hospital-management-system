'use strict';

const router = require('express').Router();
const controller = require('./billing.controller');
const schemas = require('./billing.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

router.get('/unbilled/:patientId', requirePermission('billing.manage'), validate({ params: schemas.patientParams }), controller.unbilled);

router.get('/invoices', requirePermission('billing.view'), validate({ query: schemas.invoiceList }), controller.listInvoices);
router.get('/invoices/:id', requirePermission('billing.view'), validate({ params: idParams }), controller.getInvoice);
router.post('/invoices', requirePermission('billing.manage'), validate({ body: schemas.invoiceCreate }), controller.createInvoice);
router.post('/invoices/:id/cancel', requirePermission('billing.manage'), validate({ params: idParams, body: schemas.cancel }), controller.cancelInvoice);
router.post('/invoices/:id/payments', requirePermission('payments.record'), validate({ params: idParams, body: schemas.payment }), controller.recordPayment);

router.get('/payments', requirePermission('billing.view'), validate({ query: schemas.paymentList }), controller.listPayments);
router.get('/payments/:id', requirePermission('billing.view'), validate({ params: idParams }), controller.getPayment);

module.exports = router;
