'use strict';

const router = require('express').Router();
const controller = require('./laboratory.controller');
const schemas = require('./laboratory.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission, requireAnyPermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

// Test catalogue (doctors need to read it to place requests)
router.get('/tests', requireAnyPermission('lab.view', 'lab.request', 'lab.catalog.manage'), validate({ query: schemas.testList }), controller.listTests);
router.post('/tests', requirePermission('lab.catalog.manage'), validate({ body: schemas.testBody }), controller.createTest);
router.put('/tests/:id', requirePermission('lab.catalog.manage'), validate({ params: idParams, body: schemas.testBody }), controller.updateTest);

// Requests
router.get('/requests', requirePermission('lab.view'), validate({ query: schemas.requestList }), controller.listRequests);
router.get('/requests/:id', requirePermission('lab.view'), validate({ params: idParams }), controller.getRequest);
router.post('/requests', requirePermission('lab.request'), validate({ body: schemas.requestCreate }), controller.createRequest);
router.post('/requests/:id/collect-sample', requirePermission('lab.process'), validate({ params: idParams, body: schemas.collectSample }), controller.collectSample);
router.put('/requests/:id/results', requirePermission('lab.process'), validate({ params: idParams, body: schemas.results }), controller.enterResults);
router.post('/requests/:id/cancel', requireAnyPermission('lab.request', 'lab.process'), validate({ params: idParams, body: schemas.cancel }), controller.cancelRequest);

module.exports = router;
