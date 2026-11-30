'use strict';

const router = require('express').Router();
const controller = require('./users.controller');
const schemas = require('./users.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

router.use(requirePermission('users.manage'));

router.get('/', validate({ query: schemas.list }), controller.list);
router.get('/employee-options', validate({ query: schemas.employeeOptions }), controller.employeeOptions);
router.get('/:id', validate({ params: idParams }), controller.get);
router.post('/', validate({ body: schemas.create }), controller.create);
router.put('/:id', validate({ params: idParams, body: schemas.update }), controller.update);
router.patch('/:id/status', validate({ params: idParams, body: schemas.status }), controller.setStatus);
router.post('/:id/reset-password', validate({ params: idParams, body: schemas.resetPassword }), controller.resetPassword);

module.exports = router;
