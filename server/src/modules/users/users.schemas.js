'use strict';

const { z, requiredText, optionalText, id, optionalId, email, listQuery, boolean } = require('../../utils/validators');
const { passwordSchema } = require('../../utils/password');

const username = z
  .string({ required_error: 'Username is required' })
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters')
  .max(50)
  .regex(/^[a-z0-9._-]+$/, 'Use letters, numbers, dots, dashes or underscores only');

const list = listQuery({
  roleId: optionalId,
  status: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['active', 'inactive']).optional()),
});

const create = z.object({
  username,
  fullName: requiredText(150),
  email,
  roleId: id,
  employeeId: optionalId,
  password: passwordSchema,
});

const update = z.object({
  fullName: requiredText(150),
  email,
  roleId: id,
  employeeId: optionalId,
});

const status = z.object({ isActive: boolean });

const resetPassword = z.object({ newPassword: passwordSchema });

const employeeOptions = z.object({ includeEmployeeId: optionalId, search: optionalText(100) });

module.exports = { list, create, update, status, resetPassword, employeeOptions };
