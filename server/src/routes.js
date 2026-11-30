'use strict';

/**
 * API route registry. Everything except /health, /config and /auth/login|logout
 * requires an authenticated session; each module then enforces its own
 * permissions (RBAC) on every endpoint.
 */
const router = require('express').Router();
const { authenticate, enforcePasswordChange } = require('./middleware/auth');

const systemRoutes = require('./modules/system/system.routes');
const authRoutes = require('./modules/auth/auth.routes');
const usersRoutes = require('./modules/users/users.routes');
const rolesRoutes = require('./modules/roles/roles.routes');
const auditRoutes = require('./modules/audit/audit.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const departmentsRoutes = require('./modules/departments/departments.routes');
const staffRoutes = require('./modules/staff/staff.routes');
const doctorsRoutes = require('./modules/doctors/doctors.routes');
const patientsRoutes = require('./modules/patients/patients.routes');
const appointmentsRoutes = require('./modules/appointments/appointments.routes');
const visitsRoutes = require('./modules/visits/visits.routes');
const medicalRecordsRoutes = require('./modules/medical-records/medical-records.routes');
const laboratoryRoutes = require('./modules/laboratory/laboratory.routes');
const pharmacyRoutes = require('./modules/pharmacy/pharmacy.routes');
const prescriptionsRoutes = require('./modules/prescriptions/prescriptions.routes');
const billingRoutes = require('./modules/billing/billing.routes');
const admissionsRoutes = require('./modules/admissions/admissions.routes');
const reportsRoutes = require('./modules/reports/reports.routes');

// Public
router.use('/', systemRoutes);
router.use('/auth', authRoutes);

// Protected
router.use(authenticate, enforcePasswordChange);
router.use('/users', usersRoutes);
router.use('/roles', rolesRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/departments', departmentsRoutes);
router.use('/staff', staffRoutes);
router.use('/doctors', doctorsRoutes);
router.use('/patients', patientsRoutes);
router.use('/appointments', appointmentsRoutes);
router.use('/visits', visitsRoutes);
router.use('/medical-records', medicalRecordsRoutes.records);
router.use('/nursing-notes', medicalRecordsRoutes.nursing);
router.use('/lab', laboratoryRoutes);
router.use('/pharmacy', pharmacyRoutes);
router.use('/prescriptions', prescriptionsRoutes);
router.use('/billing', billingRoutes);
router.use('/admissions', admissionsRoutes);
router.use('/reports', reportsRoutes);

module.exports = router;
