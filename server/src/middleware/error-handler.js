'use strict';

const { ZodError } = require('zod');
const multer = require('multer');
const ApiError = require('../utils/api-error');
const { config } = require('../config/env');

function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`, 'ROUTE_NOT_FOUND'));
}

function send(res, status, code, message, details) {
  const error = { code, message };
  if (details !== undefined) error.details = details;
  return res.status(status).json({ success: false, error });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return send(res, 400, 'VALIDATION_ERROR', 'Please correct the highlighted fields.', details);
  }

  if (err instanceof ApiError) {
    return send(res, err.status, err.code, err.message, err.details);
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `File is too large. Maximum size is ${config.uploads.maxMb} MB.`
        : 'File upload failed.';
    return send(res, 400, 'UPLOAD_ERROR', message);
  }

  if (err.type === 'entity.parse.failed') {
    return send(res, 400, 'INVALID_JSON', 'Request body is not valid JSON.');
  }
  if (err.type === 'entity.too.large') {
    return send(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.');
  }

  // MySQL constraint errors
  if (err.code === 'ER_DUP_ENTRY') {
    return send(res, 409, 'DUPLICATE', 'A record with the same unique value already exists.');
  }
  if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
    return send(res, 409, 'IN_USE', 'This record is referenced by other records and cannot be removed.');
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
    return send(res, 400, 'INVALID_REFERENCE', 'A referenced record does not exist.');
  }
  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return send(res, 400, 'CONSTRAINT_VIOLATION', 'The data violates a database rule.');
  }
  if (err.code === 'ECONNREFUSED' || err.code === 'ER_ACCESS_DENIED_ERROR' || err.code === 'ER_BAD_DB_ERROR') {
    console.error('[db] connection error:', err.code, err.message);
    return send(res, 503, 'DATABASE_UNAVAILABLE', 'The database is currently unavailable.');
  }

  // Unexpected error: log details server-side only, never leak stack traces.
  console.error('[error]', req.method, req.originalUrl.split('?')[0], err);
  return send(res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred. Please try again.');
}

module.exports = { notFound, errorHandler };
