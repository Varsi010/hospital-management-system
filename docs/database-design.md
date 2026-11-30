# Database design

MySQL 8 (InnoDB, utf8mb4). The schema is created by Knex migrations in `server/src/database/migrations`.
33 tables cover the 13 modules from the specification plus the supporting tables.

## Entity relationship outline

```mermaid
erDiagram
  roles ||--o{ users : has
  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : in
  users ||--o{ user_sessions : opens
  users ||--o{ audit_logs : performs
  employees |o--o| users : "linked account"
  departments ||--o{ employees : employs
  employees ||--o| doctors : "is a"
  doctors ||--o{ doctor_schedules : works
  patients ||--o{ patient_documents : owns
  patients ||--o{ appointments : books
  doctors ||--o{ appointments : attends
  appointments ||--o{ appointment_history : logs
  appointments |o--o| outpatient_visits : "check-in opens"
  wards ||--o{ admissions : holds
  patients ||--o{ admissions : admitted
  patients ||--o{ medical_records : has
  doctors ||--o{ medical_records : writes
  patients ||--o{ nursing_notes : observed
  admissions |o--o{ nursing_notes : during
  lab_tests ||--o{ lab_request_items : catalogue
  lab_requests ||--|{ lab_request_items : contains
  patients ||--o{ lab_requests : for
  medicines ||--o{ medicine_batches : stocked
  medicine_batches ||--o{ stock_movements : moves
  prescriptions ||--|{ prescription_items : contains
  medicines ||--o{ prescription_items : prescribed
  patients ||--o{ invoices : billed
  invoices ||--|{ invoice_items : contains
  invoices ||--o{ payments : paid
  employees ||--o{ attendance : records
  employees ||--o{ leave_requests : requests
```

## Tables

| Module | Tables | Notes |
|---|---|---|
| Users & roles | `roles`, `permissions`, `role_permissions`, `users`, `user_sessions`, `audit_logs` | `username` and `email` unique. Sessions store only a token hash. |
| Organisation | `departments`, `employees`, `sequences` | Employees have a type (DOCTOR, NURSE, ...) and a department. |
| Doctors | `doctors`, `doctor_schedules` | A doctor is an employee (1:1). Weekly time blocks are used for slot availability. |
| Patients | `patients`, `patient_documents` | `patient_no` and `nic` unique. Indexed on name, phone and DOB. Archived via `is_active`. |
| Appointments | `appointments`, `appointment_history`, `outpatient_visits` | `CHECK (end_at > start_at)`, index `(doctor_id, start_at)` for conflict checks. |
| Admissions | `wards`, `admissions` | Capacity and bed checks are done in the service inside a transaction. |
| Clinical | `medical_records`, `nursing_notes` | Author (doctor) and created/updated timestamps and users. |
| Laboratory | `lab_tests`, `lab_requests`, `lab_request_items` | The price is copied when requested. Who entered or corrected each result is recorded. |
| Pharmacy | `medicines`, `medicine_batches`, `stock_movements`, `prescriptions`, `prescription_items` | Stock is held per batch (expiry). Every change is a signed movement row with the balance after it. |
| Billing | `invoices`, `invoice_items`, `payments` | `DECIMAL(12,2)`. `CHECK (amount_paid <= total)`, `CHECK (amount > 0)`. Items link back to their source (`source_type`, `source_id`). |
| Staff | `attendance`, `leave_requests` | `UNIQUE (employee_id, attendance_date)`. `CHECK (end_date >= start_date)`. |

## Important relationships and rules

- **Deletion behaviour**: clinical, financial and patient history use `ON DELETE RESTRICT`. Records are never hard-deleted
  through the API. Patients, doctors, departments, users, wards and medicines are deactivated or archived instead.
  `ON DELETE CASCADE` is used only for child rows that are meaningless without their parent (invoice items,
  prescription items, lab request items, appointment history, schedules, sessions). Actor columns (`created_by`, ...)
  use `SET NULL`.
- **Available stock** = `SUM(quantity_available)` of batches with `expiry_date >= today`. Expired batches are never dispensed.
- **Outstanding balance** = `invoices.total - invoices.amount_paid`. It is updated only inside the payment transaction.
- **Billing a source once**: a source can appear on any number of cancelled invoices but only one non-cancelled invoice.
  This is enforced in the service.
- **Doctor conflict**: there can be no overlapping `SCHEDULED/CHECKED_IN/COMPLETED` appointment for the same doctor
  (or the same patient). Bookings lock the doctor row.

## Migrations and seeds

| Command (in `server/`) | Effect |
|---|---|
| `npm run db:create` | Creates the database (utf8mb4) if missing |
| `npm run db:migrate` | Applies all migrations |
| `npm run db:seed` | Roles & permissions, initial admin, fictional demo data (if `SEED_DEMO_DATA=true` and no patients exist) |
| `npm run db:setup` | create + migrate + seed |
| `npm run db:reset` | Rolls back everything, migrates, seeds (**destroys data**) |
