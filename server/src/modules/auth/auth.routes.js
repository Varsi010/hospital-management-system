'use strict';

const router = require('express').Router();
const controller = require('./auth.controller');
const schemas = require('./auth.schemas');
const { validate } = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const { loginLimiter } = require('../../middleware/rate-limit');

router.post('/login', loginLimiter, validate({ body: schemas.login }), controller.login);
router.post('/logout', controller.logout);
router.get('/me', authenticate, controller.me);
router.post('/change-password', authenticate, validate({ body: schemas.changePassword }), controller.changePassword);

module.exports = router;
