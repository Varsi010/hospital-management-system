'use strict';

const router = require('express').Router();
const controller = require('./doctors.controller');
const schemas = require('./doctors.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission, requireAnyPermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

// Doctor names are needed in many forms (appointments, lab, admissions, billing).
router.get('/options', validate({ query: schemas.options }), controller.options);

router.get('/', requirePermission('doctors.view'), validate({ query: schemas.list }), controller.list);
router.get('/:id', requirePermission('doctors.view'), validate({ params: idParams }), controller.get);
router.post('/', requirePermission('doctors.manage'), validate({ body: schemas.body }), controller.create);
router.put('/:id', requirePermission('doctors.manage'), validate({ params: idParams, body: schemas.body }), controller.update);
router.patch('/:id/status', requirePermission('doctors.manage'), validate({ params: idParams, body: schemas.status }), controller.setStatus);

router.get('/:id/schedules', requireAnyPermission('doctors.view', 'appointments.view'), validate({ params: idParams }), controller.getSchedules);
router.put('/:id/schedules', requirePermission('schedules.manage'), validate({ params: idParams, body: schemas.schedules }), controller.replaceSchedules);
router.get(
  '/:id/availability',
  requireAnyPermission('appointments.view', 'doctors.view'),
  validate({ params: idParams, query: schemas.availability }),
  controller.availability
);

module.exports = router;
