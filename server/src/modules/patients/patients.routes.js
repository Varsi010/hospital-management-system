'use strict';

const router = require('express').Router();
const controller = require('./patients.controller');
const schemas = require('./patients.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { patientDocumentUpload } = require('../../middleware/upload');
const { idParams } = require('../../utils/validators');

router.get('/', requirePermission('patients.view'), validate({ query: schemas.list }), controller.list);
router.get('/options', requirePermission('patients.view'), validate({ query: schemas.options }), controller.options);
router.get('/:id', requirePermission('patients.view'), validate({ params: idParams }), controller.get);
router.post('/', requirePermission('patients.create'), validate({ body: schemas.body }), controller.create);
router.put('/:id', requirePermission('patients.update'), validate({ params: idParams, body: schemas.body }), controller.update);
router.patch('/:id/status', requirePermission('patients.update'), validate({ params: idParams, body: schemas.status }), controller.setStatus);

// Documents (private; downloaded only through this authorised endpoint)
router.get('/:id/documents', requirePermission('patient_documents.view'), validate({ params: idParams }), controller.listDocuments);
router.post(
  '/:id/documents',
  requirePermission('patient_documents.manage'),
  validate({ params: idParams }),
  patientDocumentUpload,
  validate({ body: schemas.documentBody }),
  controller.addDocument
);
router.get(
  '/:id/documents/:docId/download',
  requirePermission('patient_documents.view'),
  validate({ params: schemas.documentParams }),
  controller.downloadDocument
);
router.delete(
  '/:id/documents/:docId',
  requirePermission('patient_documents.manage'),
  validate({ params: schemas.documentParams }),
  controller.deleteDocument
);

module.exports = router;
