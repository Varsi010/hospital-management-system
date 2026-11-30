'use strict';

const {
  z,
  requiredText,
  optionalText,
  id,
  optionalId,
  dateString,
  optionalDate,
  timeString,
  email,
  phone,
  money,
  boolean,
  listQuery,
  emptyToNull,
} = require('../../utils/validators');

const body = z.object({
  firstName: requiredText(80),
  lastName: requiredText(80),
  gender: z.preprocess(emptyToNull, z.enum(['MALE', 'FEMALE', 'OTHER']).nullable().optional()),
  dateOfBirth: optionalDate,
  nic: optionalText(20),
  phone: phone(false),
  email,
  address: optionalText(255),
  departmentId: id,
  hireDate: optionalDate,
  specialization: requiredText(120),
  qualifications: optionalText(255),
  licenseNo: requiredText(50),
  consultationFee: money,
  roomNo: optionalText(20),
});

const list = listQuery({
  departmentId: optionalId,
  status: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['active', 'inactive']).optional()),
});

const options = z.object({ departmentId: optionalId, search: optionalText(100) });

const status = z.object({ isActive: boolean });

const scheduleBlock = z
  .object({
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: timeString,
    endTime: timeString,
    slotMinutes: z.coerce.number().int().min(5, 'Minimum slot is 5 minutes').max(240).default(15),
  })
  .refine((b) => b.endTime > b.startTime, { message: 'End time must be after start time', path: ['endTime'] });

const schedules = z.object({ schedules: z.array(scheduleBlock).max(50) });

const availability = z.object({ date: dateString });

module.exports = { body, list, options, status, schedules, availability };
