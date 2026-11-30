'use strict';

/**
 * Validates req.params / req.query / req.body with zod schemas.
 * Parsed (typed, trimmed, defaulted) values are placed on `req.valid`.
 */
function validate(schemas) {
  return (req, res, next) => {
    try {
      req.valid = req.valid || {};
      if (schemas.params) req.valid.params = schemas.params.parse(req.params);
      if (schemas.query) req.valid.query = schemas.query.parse(req.query);
      if (schemas.body) req.valid.body = schemas.body.parse(req.body ?? {});
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { validate };
