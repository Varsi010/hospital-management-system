'use strict';

const router = require('express').Router();
const controller = require('./pharmacy.controller');
const schemas = require('./pharmacy.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission, requireAnyPermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

router.get('/alerts', requirePermission('pharmacy.view'), controller.alerts);
router.get('/movements', requirePermission('pharmacy.view'), validate({ query: schemas.movements }), controller.listMovements);

router.get('/medicines', requirePermission('pharmacy.view'), validate({ query: schemas.medicineList }), controller.listMedicines);
// Doctors need the medicine list (with stock) when writing prescriptions.
router.get(
  '/medicines/options',
  requireAnyPermission('pharmacy.view', 'prescriptions.create'),
  validate({ query: schemas.medicineOptions }),
  controller.medicineOptions
);
router.get('/medicines/:id', requirePermission('pharmacy.view'), validate({ params: idParams }), controller.getMedicine);
router.post('/medicines', requirePermission('pharmacy.manage'), validate({ body: schemas.medicineBody }), controller.createMedicine);
router.put('/medicines/:id', requirePermission('pharmacy.manage'), validate({ params: idParams, body: schemas.medicineBody }), controller.updateMedicine);
router.post('/medicines/:id/stock-in', requirePermission('pharmacy.manage'), validate({ params: idParams, body: schemas.stockIn }), controller.stockIn);
router.post('/medicines/:id/adjust', requirePermission('pharmacy.manage'), validate({ params: idParams, body: schemas.adjust }), controller.adjustStock);

module.exports = router;
