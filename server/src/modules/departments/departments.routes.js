'use strict';

const router = require('express').Router();
const controller = require('./departments.controller');
const schemas = require('./departments.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

// Department names are needed in many forms (doctor, staff, filters), so any
// signed-in user may read the list; details/changes require permissions.
router.get('/', validate({ query: schemas.list }), controller.list);
router.get('/:id', requirePermission('departments.view'), validate({ params: idParams }), controller.get);
router.post('/', requirePermission('departments.manage'), validate({ body: schemas.body }), controller.create);
router.put('/:id', requirePermission('departments.manage'), validate({ params: idParams, body: schemas.body }), controller.update);
router.patch('/:id/status', requirePermission('departments.manage'), validate({ params: idParams, body: schemas.status }), controller.setStatus);

module.exports = router;
