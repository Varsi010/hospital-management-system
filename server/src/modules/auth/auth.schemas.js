'use strict';

const { z } = require('zod');
const { passwordSchema } = require('../../utils/password');

const login = z.object({
  username: z.string({ required_error: 'Username is required' }).trim().min(1, 'Username is required').max(150),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required').max(200),
});

const changePassword = z
  .object({
    currentPassword: z.string({ required_error: 'Current password is required' }).min(1, 'Current password is required').max(200),
    newPassword: passwordSchema,
    confirmPassword: z.string({ required_error: 'Please confirm the new password' }),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });

module.exports = { login, changePassword };
