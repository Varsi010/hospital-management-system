'use strict';

const router = require('express').Router();
const controller = require('./appointments.controller');
const schemas = require('./appointments.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission, requireAnyPermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

router.get('/', requirePermission('appointments.view'), validate({ query: schemas.list }), controller.list);
router.get('/calendar', requirePermission('appointments.view'), validate({ query: schemas.calendar }), controller.calendar);
router.get('/:id', requirePermission('appointments.view'), validate({ params: idParams }), controller.get);
router.post('/', requirePermission('appointments.manage'), validate({ body: schemas.create }), controller.create);
router.put('/:id/reschedule', requirePermission('appointments.manage'), validate({ params: idParams, body: schemas.reschedule }), controller.reschedule);
router.post('/:id/cancel', requirePermission('appointments.manage'), validate({ params: idParams, body: schemas.cancel }), controller.cancel);
router.post('/:id/check-in', requirePermission('appointments.manage'), validate({ params: idParams }), controller.checkIn);
router.post('/:id/no-show', requirePermission('appointments.manage'), validate({ params: idParams }), controller.noShow);
router.post(
  '/:id/complete',
  requireAnyPermission('appointments.complete', 'appointments.manage'),
  validate({ params: idParams }),
  controller.complete
);

module.exports = router;
