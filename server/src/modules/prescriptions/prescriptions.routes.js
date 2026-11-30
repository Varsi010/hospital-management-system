'use strict';

const router = require('express').Router();
const controller = require('./prescriptions.controller');
const schemas = require('./prescriptions.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

router.get('/', requirePermission('prescriptions.view'), validate({ query: schemas.list }), controller.list);
router.get('/:id', requirePermission('prescriptions.view'), validate({ params: idParams }), controller.get);
router.post('/', requirePermission('prescriptions.create'), validate({ body: schemas.create }), controller.create);
router.post('/:id/cancel', requirePermission('prescriptions.create'), validate({ params: idParams, body: schemas.cancel }), controller.cancel);
router.post('/:id/dispense', requirePermission('pharmacy.dispense'), validate({ params: idParams, body: schemas.dispense }), controller.dispense);

module.exports = router;
