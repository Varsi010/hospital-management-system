'use strict';

const router = require('express').Router();
const asyncHandler = require('../../utils/async-handler');
const { ok } = require('../../utils/response');
const { ctxFrom } = require('../../utils/context');
const { validate } = require('../../middleware/validate');
const { requirePermission, requireAnyPermission } = require('../../middleware/authorize');
const { z, idParams } = require('../../utils/validators');
const service = require('./roles.service');

// Role list is needed by the user-management screen as well as the role editor.
router.get('/', requireAnyPermission('users.manage', 'roles.manage'), asyncHandler(async (req, res) => ok(res, await service.listRoles())));

router.get('/permissions', requireAnyPermission('users.manage', 'roles.manage'), asyncHandler(async (req, res) => ok(res, await service.listPermissions())));

router.put(
  '/:id/permissions',
  requirePermission('roles.manage'),
  validate({ params: idParams, body: z.object({ permissions: z.array(z.string().max(60)).max(200) }) }),
  asyncHandler(async (req, res) =>
    ok(res, await service.updateRolePermissions(req.valid.params.id, req.valid.body.permissions, ctxFrom(req)))
  )
);

module.exports = router;
