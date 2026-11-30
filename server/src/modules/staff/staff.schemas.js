'use strict';

const {
  z,
  requiredText,
  optionalText,
  id,
  optionalId,
  dateString,
  optionalDate,
  optionalTime,
  email,
  phone,
  listQuery,
  emptyToNull,
} = require('../../utils/validators');

const GENDERS = ['MALE', 'FEMALE', 'OTHER'];
// Doctors are created from the Doctors module (needs specialization/licence).
const STAFF_TYPES = ['ADMINISTRATOR', 'NURSE', 'RECEPTIONIST', 'LAB_STAFF', 'PHARMACIST', 'ACCOUNTANT', 'OTHER'];
const ALL_TYPES = [...STAFF_TYPES, 'DOCTOR'];
const STATUSES = ['ACTIVE', 'ON_LEAVE', 'INACTIVE'];
const ATTENDANCE = ['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'ON_LEAVE'];
const LEAVE_TYPES = ['ANNUAL', 'SICK', 'CASUAL', 'MATERNITY', 'UNPAID', 'OTHER'];

const optEnum = (values) => z.preprocess(emptyToNull, z.enum(values).nullable().optional());

const employeeBody = z.object({
  firstName: requiredText(80),
  lastName: requiredText(80),
  gender: optEnum(GENDERS),
  dateOfBirth: optionalDate,
  nic: optionalText(20),
  phone: phone(false),
  email,
  address: optionalText(255),
  jobTitle: optionalText(100),
  employeeType: z.enum(STAFF_TYPES, { errorMap: () => ({ message: 'Select a valid employee type' }) }),
  departmentId: optionalId,
  hireDate: optionalDate,
});

// Updating: type may stay DOCTOR for doctor employees (service enforces rules).
const employeeUpdate = employeeBody.extend({ employeeType: z.enum(ALL_TYPES) });

const list = listQuery({
  departmentId: optionalId,
  employeeType: optEnum(ALL_TYPES),
  status: optEnum(STATUSES),
});

const status = z.object({ status: z.enum(STATUSES) });

const attendanceSheetQuery = z.object({ date: dateString, departmentId: optionalId });

const attendanceSave = z.object({
  date: dateString,
  records: z
    .array(
      z.object({
        employeeId: id,
        status: z.enum(ATTENDANCE),
        checkIn: optionalTime,
        checkOut: optionalTime,
        notes: optionalText(255),
      })
    )
    .min(1, 'Add at least one attendance record')
    .max(1000),
});

const attendanceHistoryQuery = z.object({ dateFrom: optionalDate, dateTo: optionalDate });

const leaveList = listQuery({
  employeeId: optionalId,
  status: optEnum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']),
  dateFrom: optionalDate,
  dateTo: optionalDate,
});

const leaveCreate = z
  .object({
    employeeId: id,
    leaveType: z.enum(LEAVE_TYPES),
    startDate: dateString,
    endDate: dateString,
    reason: optionalText(500),
  })
  .refine((d) => d.endDate >= d.startDate, { message: 'End date must be on or after start date', path: ['endDate'] });

const leaveStatus = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'CANCELLED']),
  reviewNote: optionalText(255),
});

module.exports = {
  employeeBody,
  employeeUpdate,
  list,
  status,
  attendanceSheetQuery,
  attendanceSave,
  attendanceHistoryQuery,
  leaveList,
  leaveCreate,
  leaveStatus,
};
