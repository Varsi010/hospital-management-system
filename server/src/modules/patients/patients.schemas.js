'use strict';

const {
  z,
  requiredText,
  optionalText,
  optionalId,
  dateString,
  email,
  phone,
  boolean,
  optionalBoolean,
  listQuery,
  emptyToNull,
} = require('../../utils/validators');
const { toSqlDate } = require('../../utils/dates');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const body = z.object({
  firstName: requiredText(80),
  lastName: requiredText(80),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER'], { errorMap: () => ({ message: 'Select a gender' }) }),
  dateOfBirth: dateString.refine((d) => d <= toSqlDate(new Date()), 'Date of birth cannot be in the future'),
  nic: z.preprocess(
    emptyToNull,
    z.string().trim().toUpperCase().max(20).regex(/^[0-9A-Z-]{5,20}$/, 'Enter a valid NIC/ID number').nullable().optional()
  ),
  phone: phone(true),
  email,
  address: optionalText(255),
  city: optionalText(80),
  bloodGroup: z.preprocess(emptyToNull, z.enum(BLOOD_GROUPS).nullable().optional()),
  allergies: optionalText(2000),
  emergencyContactName: optionalText(150),
  emergencyContactPhone: phone(false),
  emergencyContactRelation: optionalText(50),
  // Set to true after the user confirms a "possible duplicate" warning.
  allowPossibleDuplicate: optionalBoolean,
});

const list = listQuery({
  gender: z.preprocess(emptyToNull, z.enum(['MALE', 'FEMALE', 'OTHER']).nullable().optional()),
  status: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['active', 'inactive']).optional()),
});

const options = z.object({ search: optionalText(100), includeId: optionalId });

const status = z.object({ isActive: boolean });

const documentBody = z.object({ description: optionalText(255) });

const documentParams = z.object({
  id: z.coerce.number().int().positive(),
  docId: z.coerce.number().int().positive(),
});

module.exports = { body, list, options, status, documentBody, documentParams };
