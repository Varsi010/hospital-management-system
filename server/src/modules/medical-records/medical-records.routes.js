'use strict';

const express = require('express');
const controller = require('./medical-records.controller');
const schemas = require('./medical-records.schemas');
const { validate } = require('../../middleware/validate');
const { requirePermission } = require('../../middleware/authorize');
const { idParams } = require('../../utils/validators');

const records = express.Router();
records.get('/', requirePermission('medical_records.view'), validate({ query: schemas.list }), controller.list);
records.get('/:id', requirePermission('medical_records.view'), validate({ params: idParams }), controller.get);
records.post('/', requirePermission('medical_records.create'), validate({ body: schemas.recordBody }), controller.create);
records.put('/:id', requirePermission('medical_records.create'), validate({ params: idParams, body: schemas.recordBody }), controller.update);

const nursing = express.Router();
nursing.get('/', requirePermission('nursing_notes.view'), validate({ query: schemas.nursingList }), controller.listNursing);
nursing.post('/', requirePermission('nursing_notes.create'), validate({ body: schemas.nursingBody }), controller.createNursing);

module.exports = { records, nursing };
