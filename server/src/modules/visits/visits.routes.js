'use strict';

const router = require('express').Router();
const controller = require('./visits.controller');
const schemas = require('./visits.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

router.get('/', requirePermission('visits.view'), validate({ query: schemas.list }), controller.list);
router.post('/', requirePermission('visits.manage'), validate({ body: schemas.create }), controller.create);
router.patch('/:id/status', requirePermission('visits.manage'), validate({ params: idParams, body: schemas.status }), controller.setStatus);

module.exports = router;
