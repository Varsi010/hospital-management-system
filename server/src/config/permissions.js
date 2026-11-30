'use strict';

/**
 * Central definition of roles and permissions (RBAC).
 *
 * - PERMISSIONS is the master list of permission codes. They are inserted into
 *   the `permissions` table by the seed.
 * - ROLE_DEFAULTS is the initial permission set for each role. Administrators
 *   can refine non-admin roles later from the "Roles & Permissions" screen;
 *   the backend always reads the effective permissions from the database.
 */

const ROLES = [
  { code: 'ADMIN', name: 'Administrator', description: 'Manages users, roles, departments, staff, configuration and administrative reports.' },
  { code: 'DOCTOR', name: 'Doctor', description: 'Views relevant patient records; records diagnoses, prescriptions, treatment notes and lab requests.' },
  { code: 'NURSE', name: 'Nurse', description: 'Views relevant patient details; records nursing observations and care activities.' },
  { code: 'RECEPTIONIST', name: 'Receptionist', description: 'Registers patients, manages appointments, check-in and admissions.' },
  { code: 'LAB_STAFF', name: 'Laboratory Staff', description: 'Processes laboratory requests, samples and results.' },
  { code: 'PHARMACIST', name: 'Pharmacist', description: 'Processes prescriptions and manages medicine stock and expiry.' },
  { code: 'ACCOUNTANT', name: 'Accountant', description: 'Creates bills, records payments and views financial reports.' },
];

// [code, module, description]
const PERMISSIONS = [
  ['dashboard.view', 'Dashboard', 'View the dashboard'],

  ['users.manage', 'Users & Roles', 'Create/update users, activate/deactivate accounts and reset passwords'],
  ['roles.manage', 'Users & Roles', 'Edit role permissions'],
  ['audit.view', 'Users & Roles', 'View audit logs'],

  ['departments.view', 'Departments', 'View departments'],
  ['departments.manage', 'Departments', 'Create and update departments'],

  ['doctors.view', 'Doctors', 'View doctor profiles and schedules'],
  ['doctors.manage', 'Doctors', 'Create and update doctor profiles'],
  ['schedules.manage', 'Doctors', 'Manage doctor weekly schedules'],

  ['patients.view', 'Patients', 'Search and view patient profiles'],
  ['patients.create', 'Patients', 'Register new patients'],
  ['patients.update', 'Patients', 'Update and archive patient details'],
  ['patient_documents.view', 'Patients', 'View/download patient documents'],
  ['patient_documents.manage', 'Patients', 'Upload and delete patient documents'],

  ['appointments.view', 'Appointments', 'View appointments'],
  ['appointments.manage', 'Appointments', 'Book, reschedule, cancel and check in appointments'],
  ['appointments.complete', 'Appointments', 'Mark appointments as completed'],

  ['visits.view', 'Outpatients', 'View outpatient visits'],
  ['visits.manage', 'Outpatients', 'Register walk-in visits and update visit status'],

  ['medical_records.view', 'Medical Records', 'View medical records'],
  ['medical_records.create', 'Medical Records', 'Create and edit own medical records (doctors)'],
  ['nursing_notes.view', 'Medical Records', 'View nursing observations'],
  ['nursing_notes.create', 'Medical Records', 'Record nursing observations'],

  ['prescriptions.view', 'Prescriptions', 'View prescriptions'],
  ['prescriptions.create', 'Prescriptions', 'Write and cancel prescriptions (doctors)'],

  ['lab.view', 'Laboratory', 'View laboratory requests and results'],
  ['lab.request', 'Laboratory', 'Create and cancel laboratory requests'],
  ['lab.process', 'Laboratory', 'Record sample collection and enter results'],
  ['lab.catalog.manage', 'Laboratory', 'Manage the laboratory test catalogue'],

  ['pharmacy.view', 'Pharmacy', 'View medicine inventory and stock movements'],
  ['pharmacy.manage', 'Pharmacy', 'Manage medicines, stock receipts and adjustments'],
  ['pharmacy.dispense', 'Pharmacy', 'Dispense prescriptions'],

  ['billing.view', 'Billing', 'View invoices and payments'],
  ['billing.manage', 'Billing', 'Create and cancel invoices'],
  ['payments.record', 'Billing', 'Record payments against invoices'],

  ['admissions.view', 'Admissions', 'View inpatient admissions and wards'],
  ['admissions.manage', 'Admissions', 'Admit, transfer and discharge patients'],
  ['wards.manage', 'Admissions', 'Create and update wards'],

  ['staff.view', 'Staff', 'View employee records'],
  ['staff.manage', 'Staff', 'Register and update employees'],
  ['attendance.manage', 'Staff', 'Record staff attendance'],
  ['leave.manage', 'Staff', 'Record and approve leave'],

  ['reports.patients', 'Reports', 'View patient reports'],
  ['reports.appointments', 'Reports', 'View appointment reports'],
  ['reports.revenue', 'Reports', 'View revenue reports'],
  ['reports.pharmacy', 'Reports', 'View pharmacy/inventory reports'],
  ['reports.laboratory', 'Reports', 'View laboratory reports'],
  ['reports.staff', 'Reports', 'View staff reports'],
];

const ALL_CODES = PERMISSIONS.map((p) => p[0]);

// Administrators manage the system but, by default, do not perform clinical or
// financial transactions (separation of duties). They can be granted later.
const ADMIN_EXCLUDED = [
  'medical_records.view',
  'medical_records.create',
  'nursing_notes.view',
  'nursing_notes.create',
  'prescriptions.view',
  'prescriptions.create',
  'lab.request',
  'lab.process',
  'pharmacy.manage',
  'pharmacy.dispense',
  'appointments.complete',
  'billing.manage',
  'payments.record',
];

const ROLE_DEFAULTS = {
  ADMIN: ALL_CODES.filter((c) => !ADMIN_EXCLUDED.includes(c)),
  DOCTOR: [
    'dashboard.view', 'departments.view', 'doctors.view',
    'patients.view', 'patient_documents.view', 'patient_documents.manage',
    'appointments.view', 'appointments.complete',
    'visits.view', 'visits.manage',
    'medical_records.view', 'medical_records.create', 'nursing_notes.view',
    'prescriptions.view', 'prescriptions.create',
    'lab.view', 'lab.request',
    'admissions.view', 'admissions.manage',
  ],
  NURSE: [
    'dashboard.view', 'departments.view', 'doctors.view',
    'patients.view', 'patient_documents.view',
    'appointments.view', 'visits.view', 'visits.manage',
    'medical_records.view', 'nursing_notes.view', 'nursing_notes.create',
    'prescriptions.view', 'lab.view', 'admissions.view',
  ],
  RECEPTIONIST: [
    'dashboard.view', 'departments.view', 'doctors.view', 'schedules.manage',
    'patients.view', 'patients.create', 'patients.update',
    'patient_documents.view', 'patient_documents.manage',
    'appointments.view', 'appointments.manage',
    'visits.view', 'visits.manage',
    'admissions.view', 'admissions.manage',
    'reports.patients', 'reports.appointments',
  ],
  LAB_STAFF: [
    'dashboard.view', 'patients.view', 'doctors.view',
    'lab.view', 'lab.process', 'lab.catalog.manage', 'reports.laboratory',
  ],
  PHARMACIST: [
    'dashboard.view', 'patients.view', 'doctors.view',
    'prescriptions.view', 'pharmacy.view', 'pharmacy.manage', 'pharmacy.dispense',
    'reports.pharmacy',
  ],
  ACCOUNTANT: [
    'dashboard.view', 'patients.view', 'doctors.view', 'departments.view',
    'billing.view', 'billing.manage', 'payments.record',
    'admissions.view', 'reports.revenue',
  ],
};

// Roles whose permissions cannot be edited from the UI (prevents lock-out).
const LOCKED_ROLES = ['ADMIN'];

module.exports = { ROLES, PERMISSIONS, ALL_CODES, ROLE_DEFAULTS, LOCKED_ROLES };
