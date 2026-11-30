'use strict';

const router = require('express').Router();
const controller = require('./staff.controller');
const schemas = require('./staff.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission, requireAnyPermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

// Attendance
router.get('/attendance', requirePermission('attendance.manage'), validate({ query: schemas.attendanceSheetQuery }), controller.attendanceSheet);
router.post('/attendance', requirePermission('attendance.manage'), validate({ body: schemas.attendanceSave }), controller.saveAttendance);

// Leave
router.get('/leave', requireAnyPermission('leave.manage', 'staff.view'), validate({ query: schemas.leaveList }), controller.listLeave);
router.post('/leave', requirePermission('leave.manage'), validate({ body: schemas.leaveCreate }), controller.createLeave);
router.patch('/leave/:id/status', requirePermission('leave.manage'), validate({ params: idParams, body: schemas.leaveStatus }), controller.setLeaveStatus);

// Employees
router.get('/', requirePermission('staff.view'), validate({ query: schemas.list }), controller.list);
router.get('/:id', requirePermission('staff.view'), validate({ params: idParams }), controller.get);
router.get(
  '/:id/attendance',
  requireAnyPermission('staff.view', 'attendance.manage'),
  validate({ params: idParams, query: schemas.attendanceHistoryQuery }),
  controller.attendanceHistory
);
router.post('/', requirePermission('staff.manage'), validate({ body: schemas.employeeBody }), controller.create);
router.put('/:id', requirePermission('staff.manage'), validate({ params: idParams, body: schemas.employeeUpdate }), controller.update);
router.patch('/:id/status', requirePermission('staff.manage'), validate({ params: idParams, body: schemas.status }), controller.setStatus);

module.exports = router;
