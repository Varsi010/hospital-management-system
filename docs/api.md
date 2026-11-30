# REST API reference

Base URL: `http://localhost:5000/api` (or `/api` through the Vite proxy).

**Response shape**

```json
{ "success": true, "data": { }, "meta": { "page": 1, "pageSize": 20, "total": 135, "totalPages": 7 } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [{ "field": "phone", "message": "..." }] } }
```

**Status codes**: 200 OK · 201 Created · 400 validation/bad request · 401 not signed in / session expired ·
403 missing permission · 404 not found · 409 conflict (duplicate, schedule clash, insufficient stock, invalid status) ·
413 body too large · 429 too many login attempts · 500 unexpected error · 503 database unavailable.

**List endpoints** accept `page`, `pageSize` (max 100), `search`, `sortBy`, `sortDir=asc|desc`, plus the filters shown.

**Authentication**: `POST /auth/login` sets an httpOnly cookie (`hms_session`). In Postman, cookies are kept
automatically. `Authorization: Bearer <token>` is also accepted for API clients.

## Public

| Method | Path | Description |
|---|---|---|
| GET | `/health` | API + database status (503 if the DB is down) |
| GET | `/config` | Hospital name, currency, upload limit (non-sensitive) |
| POST | `/auth/login` | `{ username, password }` (username or email). Rate-limited. |
| POST | `/auth/logout` | Revokes the current session |

## Auth (signed in)

| Method | Path | Permission | Description |
|---|---|---|---|
| GET | `/auth/me` | — | Current user, role, permissions, session settings |
| POST | `/auth/change-password` | — | `{ currentPassword, newPassword, confirmPassword }` |

## Administration

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/users` | users.manage | filters `roleId`, `status=active\|inactive` |
| GET | `/users/employee-options` | users.manage | employees without an account |
| GET/POST/PUT | `/users`, `/users/:id` | users.manage | create needs a temporary `password` |
| PATCH | `/users/:id/status` | users.manage | `{ isActive }`. Cannot deactivate self or the last admin. |
| POST | `/users/:id/reset-password` | users.manage | `{ newPassword }`. Forces a change at next login and revokes sessions. |
| GET | `/roles`, `/roles/permissions` | users.manage or roles.manage | |
| PUT | `/roles/:id/permissions` | roles.manage | `{ permissions: [codes] }` (Administrator role is locked) |
| GET | `/audit-logs`, `/audit-logs/actions` | audit.view | filters `userId`, `action`, `entityType`, `dateFrom`, `dateTo` |

## Organisation

| Method | Path | Permission |
|---|---|---|
| GET | `/departments` | any signed-in user |
| GET | `/departments/:id` | departments.view |
| POST, PUT, PATCH `/:id/status` | `/departments` | departments.manage |
| GET | `/doctors/options` | any signed-in user |
| GET | `/doctors`, `/doctors/:id` | doctors.view |
| POST, PUT, PATCH `/:id/status` | `/doctors` | doctors.manage |
| GET | `/doctors/:id/schedules` | doctors.view or appointments.view |
| PUT | `/doctors/:id/schedules` | schedules.manage: `{ schedules: [{ dayOfWeek, startTime, endTime, slotMinutes }] }` |
| GET | `/doctors/:id/availability?date=` | appointments.view or doctors.view |
| GET | `/staff`, `/staff/:id`, `/staff/:id/attendance` | staff.view |
| POST, PUT, PATCH `/:id/status` | `/staff` | staff.manage |
| GET/POST | `/staff/attendance` | attendance.manage: daily sheet / bulk save `{ date, records[] }` |
| GET | `/staff/leave` | leave.manage or staff.view |
| POST, PATCH `/leave/:id/status` | `/staff/leave` | leave.manage |

## Patients

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/patients` | patients.view | filters `gender`, `status` |
| GET | `/patients/options?search=` | patients.view | picker (max 20) |
| GET | `/patients/:id` | patients.view | includes summary |
| POST | `/patients` | patients.create | 409 `POSSIBLE_DUPLICATE` (name + DOB match). Resend with `allowPossibleDuplicate: true`. |
| PUT | `/patients/:id` | patients.update | |
| PATCH | `/patients/:id/status` | patients.update | archive or reactivate |
| GET | `/patients/:id/documents` | patient_documents.view | |
| POST | `/patients/:id/documents` | patient_documents.manage | multipart `file` (PDF/JPG/PNG) + `description` |
| GET | `/patients/:id/documents/:docId/download` | patient_documents.view | |
| DELETE | `/patients/:id/documents/:docId` | patient_documents.manage | |

## Appointments & outpatients

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/appointments` | appointments.view | filters `dateFrom`, `dateTo`, `doctorId`, `patientId`, `departmentId`, `status`. Doctors see only their own. |
| GET | `/appointments/calendar?dateFrom&dateTo` | appointments.view | max 62 days |
| GET | `/appointments/:id` | appointments.view | includes history |
| POST | `/appointments` | appointments.manage | `{ patientId, doctorId, date, startTime, durationMinutes, reason }`. 409 `SCHEDULE_CONFLICT` / `PATIENT_CONFLICT` / `OUTSIDE_SCHEDULE`. |
| PUT | `/appointments/:id/reschedule` | appointments.manage | |
| POST | `/appointments/:id/cancel` | appointments.manage | `{ reason }` |
| POST | `/appointments/:id/check-in` | appointments.manage | same day only; opens an OPD visit |
| POST | `/appointments/:id/complete` | appointments.complete or appointments.manage | |
| POST | `/appointments/:id/no-show` | appointments.manage | |
| GET/POST | `/visits` | visits.view / visits.manage | walk-ins |
| PATCH | `/visits/:id/status` | visits.manage | |

## Clinical

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/medical-records` | medical_records.view | filters `patientId`, `doctorId`, `dateFrom`, `dateTo`, `mine` |
| GET | `/medical-records/:id` | medical_records.view | includes prescriptions and lab requests |
| POST/PUT | `/medical-records[/:id]` | medical_records.create | user must be linked to a doctor; edit = author only |
| GET/POST | `/nursing-notes` | nursing_notes.view / nursing_notes.create | vitals + notes |
| GET | `/lab/tests` | lab.view, lab.request or lab.catalog.manage | |
| POST/PUT | `/lab/tests[/:id]` | lab.catalog.manage | |
| GET | `/lab/requests`, `/lab/requests/:id` | lab.view | |
| POST | `/lab/requests` | lab.request | `{ patientId, testIds[], priority, doctorId? }` |
| POST | `/lab/requests/:id/collect-sample` | lab.process | |
| PUT | `/lab/requests/:id/results` | lab.process | `{ items: [{ itemId, resultValue, isAbnormal, ... }] }` |
| POST | `/lab/requests/:id/cancel` | lab.request or lab.process | |

## Pharmacy & prescriptions

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/pharmacy/medicines` | pharmacy.view | filter `stock=low\|out\|ok` |
| GET | `/pharmacy/medicines/options` | pharmacy.view or prescriptions.create | |
| GET | `/pharmacy/medicines/:id` | pharmacy.view | batches + movements |
| POST/PUT | `/pharmacy/medicines[/:id]` | pharmacy.manage | |
| POST | `/pharmacy/medicines/:id/stock-in` | pharmacy.manage | `{ batchNo, expiryDate, quantity, ... }` |
| POST | `/pharmacy/medicines/:id/adjust` | pharmacy.manage | `{ batchId, adjustmentType, quantity, reason }` |
| GET | `/pharmacy/movements`, `/pharmacy/alerts` | pharmacy.view | |
| GET | `/prescriptions`, `/prescriptions/:id` | prescriptions.view | |
| POST | `/prescriptions` | prescriptions.create | doctors only |
| POST | `/prescriptions/:id/cancel` | prescriptions.create | prescriber only, while PENDING |
| POST | `/prescriptions/:id/dispense` | pharmacy.dispense | `{ items: [{ prescriptionItemId, quantity }] }`. All-or-nothing; 409 `INSUFFICIENT_STOCK`. |

## Billing

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/billing/unbilled/:patientId` | billing.manage | suggested charges |
| GET | `/billing/invoices`, `/billing/invoices/:id` | billing.view | `outstandingOnly=true` |
| POST | `/billing/invoices` | billing.manage | `{ patientId, discount, items: [{ itemType, description, quantity, unitPrice, sourceType?, sourceId? }] }` |
| POST | `/billing/invoices/:id/cancel` | billing.manage | only without payments |
| POST | `/billing/invoices/:id/payments` | payments.record | `{ amount, method, transactionRef? }`. Cannot exceed the balance. |
| GET | `/billing/payments`, `/billing/payments/:id` | billing.view | receipt data |

## Admissions

| Method | Path | Permission |
|---|---|---|
| GET | `/admissions/wards` | admissions.view |
| POST/PUT | `/admissions/wards[/:id]` | wards.manage |
| GET | `/admissions`, `/admissions/:id` | admissions.view |
| POST | `/admissions` | admissions.manage |
| PUT | `/admissions/:id` | admissions.manage (transfer / update) |
| POST | `/admissions/:id/discharge` | admissions.manage |

## Reports & dashboard

All reports accept `dateFrom` and `dateTo` (default: last 30 days).

| Method | Path | Permission |
|---|---|---|
| GET | `/dashboard/summary` | dashboard.view (sections depend on permissions) |
| GET | `/reports/patients` | reports.patients |
| GET | `/reports/appointments` | reports.appointments (+ `doctorId`, `departmentId`) |
| GET | `/reports/revenue` | reports.revenue |
| GET | `/reports/pharmacy` | reports.pharmacy |
| GET | `/reports/laboratory` | reports.laboratory |
| GET | `/reports/staff` | reports.staff |
