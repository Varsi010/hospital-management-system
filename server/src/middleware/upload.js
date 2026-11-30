'use strict';

/**
 * Patient document uploads: restricted file types and size, random stored
 * file names, saved in a private folder that is NOT served statically.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { config } = require('../config/env');
const ApiError = require('../utils/api-error');

const ALLOWED = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

const documentsDir = path.join(config.uploads.dir, 'patient-documents');

const storage = multer.diskStorage({
  destination(req, file, cb) {
    fs.mkdir(documentsDir, { recursive: true }, (err) => cb(err, documentsDir));
  },
  filename(req, file, cb) {
    cb(null, `${crypto.randomUUID()}${ALLOWED[file.mimetype]}`);
  },
});

const patientDocumentUpload = multer({
  storage,
  limits: { fileSize: config.uploads.maxMb * 1024 * 1024, files: 1 },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED[file.mimetype] || !ALLOWED_EXTENSIONS.includes(ext)) {
      return cb(ApiError.badRequest('Only PDF, JPG and PNG files are allowed.', undefined, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
}).single('file');

module.exports = { patientDocumentUpload, documentsDir };
