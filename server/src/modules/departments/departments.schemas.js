'use strict';

const { z, requiredText, optionalText, phone, boolean } = require('../../utils/validators');

const body = z.object({
  code: z
    .string({ required_error: 'Code is required' })
    .trim()
    .toUpperCase()
    .min(2, 'Code must be at least 2 characters')
    .max(20)
    .regex(/^[A-Z0-9_-]+$/, 'Use letters, numbers, dash or underscore'),
  name: requiredText(100),
  description: optionalText(500),
  location: optionalText(150),
  phone: phone(false),
});

const list = z.object({
  search: optionalText(100),
  status: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['active', 'inactive']).optional()),
});

const status = z.object({ isActive: boolean });

module.exports = { body, list, status };
