'use strict';

const router = require('express').Router();
const controller = require('./admissions.controller');
const schemas = require('./admissions.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

router.get('/wards', requirePermission('admissions.view'), controller.listWards);
router.post('/wards', requirePermission('wards.manage'), validate({ body: schemas.wardBody }), controller.createWard);
router.put('/wards/:id', requirePermission('wards.manage'), validate({ params: idParams, body: schemas.wardBody }), controller.updateWard);

router.get('/', requirePermission('admissions.view'), validate({ query: schemas.list }), controller.list);
router.get('/:id', requirePermission('admissions.view'), validate({ params: idParams }), controller.get);
router.post('/', requirePermission('admissions.manage'), validate({ body: schemas.admit }), controller.admit);
router.put('/:id', requirePermission('admissions.manage'), validate({ params: idParams, body: schemas.update }), controller.update);
router.post('/:id/discharge', requirePermission('admissions.manage'), validate({ params: idParams, body: schemas.discharge }), controller.discharge);

module.exports = router;
